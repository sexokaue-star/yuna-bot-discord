import { type Guild, PermissionFlagsBits } from "discord.js";
import { type ComponentInteraction, defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import {
	countRoleMenus,
	createRoleMenu,
	deleteRoleMenu,
	findRoleMenu,
	listRoleMenus,
	type StoredRoleMenu,
} from "@database/repositories/roleMenuRepository";
import { type ContainerMessage, formValue, modalForm, pickedChannelId, redrawPanel } from "@lib/discord";
import {
	changeRoleMenu,
	offerProblem,
	publishRoleMenu,
	ROLE_MENU_ADMIN_ID,
	roleMenuEditor,
	roleMenuHub,
	splitOffer,
	takeDownRoleMenu,
} from "@lib/roles";
import { ROLE_MENU_LIMITS, roleMenuBody } from "@testify/shared";

function wordingFrom(interaction: ComponentInteraction): { title: string; description: string } {
	const title = roleMenuBody.shape.title.safeParse(formValue(interaction, "title"));
	const description = roleMenuBody.shape.description.safeParse(formValue(interaction, "description"));
	if (!title.success) throw new UserFacingError("Um menu precisa de um título com até 80 caracteres, sem HTML.");
	if (!description.success) throw new UserFacingError("Mantenha a descrição com menos de 1.000 caracteres, sem HTML.");

	return { title: title.data, description: description.data };
}

function wordingForm(action: string, args: string[], menu?: StoredRoleMenu): ReturnType<typeof modalForm> {
	return modalForm({
		id: ROLE_MENU_ADMIN_ID,
		action,
		args,
		title: menu === undefined ? "Novo menu de cargos" : "Textos do menu de cargos",
		fields: [
			{
				id: "title",
				label: "Título",
				maxLength: ROLE_MENU_LIMITS.maxTitle,
				placeholder: "Escolha seus cargos",
				value: menu?.title ?? "",
			},
			{
				id: "description",
				label: "Descrição",
				paragraph: true,
				required: false,
				maxLength: ROLE_MENU_LIMITS.maxDescription,
				placeholder: "Para que servem esses cargos, mostrado acima da lista.",
				value: menu?.description ?? "",
			},
		],
	});
}

async function menuOf(guild: Guild, menuId: string): Promise<StoredRoleMenu> {
	const menu = await findRoleMenu(guild.id, menuId);
	if (menu === null) throw new UserFacingError("Esse menu de cargos foi apagado.");

	return menu;
}

export default defineButton({
	id: ROLE_MENU_ADMIN_ID,
	ownerOnly: true,

	async run(interaction, context) {
		const guild = interaction.guild;
		if (guild === null) return;

		if (!interaction.inCachedGuild() || !interaction.member.permissions.has(PermissionFlagsBits.ManageRoles)) {
			throw new UserFacingError("Você precisa da permissão Gerenciar Cargos para alterar os menus de cargos.");
		}

		const ownerId = interaction.user.id;
		const [menuId = ""] = context.args;
		const editor = (menu: StoredRoleMenu, extra: { note?: string; refused?: string[] } = {}): ContainerMessage =>
			roleMenuEditor({ menu, ...extra }, ownerId);
		const withNote = (note: string | null): { note?: string } => (note === null ? {} : { note });

		switch (context.action) {
			case "hub": {
				await redrawPanel(interaction, roleMenuHub(await listRoleMenus(guild.id), ownerId));
				return;
			}

			case "new": {
				if (!interaction.isButton()) return;
				if ((await countRoleMenus(guild.id)) >= ROLE_MENU_LIMITS.maxPerGuild) {
					throw new UserFacingError("Esse é o máximo de menus que um servidor pode ter. Apague um para criar outro.");
				}

				await interaction.showModal(wordingForm("new-save", [ownerId]));
				return;
			}

			case "new-save": {
				const wording = wordingFrom(interaction);
				if ((await countRoleMenus(guild.id)) >= ROLE_MENU_LIMITS.maxPerGuild) {
					throw new UserFacingError("Esse é o máximo de menus que um servidor pode ter. Apague um para criar outro.");
				}

				const channelId = interaction.channelId ?? guild.systemChannelId;
				if (channelId === null) throw new UserFacingError("Abra `/menu-cargos` em um canal de texto.");

				const menu = await createRoleMenu(guild.id, { ...wording, channelId, roleIds: [], mode: "many" }, ownerId);
				await redrawPanel(interaction, editor(menu, { note: "Criado. Escolha os cargos a oferecer e depois poste." }));
				return;
			}

			case "edit":
			case "delete-no": {
				await redrawPanel(interaction, editor(await menuOf(guild, menuId)));
				return;
			}

			case "text": {
				if (!interaction.isButton()) return;
				await interaction.showModal(wordingForm("text-save", [menuId, ownerId], await menuOf(guild, menuId)));
				return;
			}

			case "text-save": {
				const wording = wordingFrom(interaction);
				const result = await changeRoleMenu(guild, await menuOf(guild, menuId), wording, ownerId);
				await redrawPanel(interaction, editor(result.menu, withNote(result.note ?? "Textos salvos.")));
				return;
			}

			case "mode": {
				const menu = await menuOf(guild, menuId);
				const mode = menu.mode === "one" ? "many" : "one";
				const result = await changeRoleMenu(guild, menu, { mode }, ownerId);
				await redrawPanel(interaction, editor(result.menu, withNote(result.note)));
				return;
			}

			case "roles": {
				if (!interaction.isRoleSelectMenu()) return;

				const member = await guild.members.fetch(ownerId).catch(() => null);
				if (member === null) throw new UserFacingError("Não consegui encontrar você neste servidor.");

				const { kept, refused } = splitOffer(interaction.values, (roleId) => offerProblem(member, roleId, guild));
				const result = await changeRoleMenu(guild, await menuOf(guild, menuId), { roleIds: kept }, ownerId);
				await redrawPanel(interaction, editor(result.menu, { ...withNote(result.note), refused }));
				return;
			}

			case "channel": {
				const channelId = await pickedChannelId(interaction, guild);
				if (channelId === null) return;

				const result = await changeRoleMenu(guild, await menuOf(guild, menuId), { channelId }, ownerId);
				await redrawPanel(interaction, editor(result.menu, withNote(result.note)));
				return;
			}

			case "post": {
				const menu = await menuOf(guild, menuId);
				const messageId = await publishRoleMenu(guild, menu);
				await redrawPanel(interaction, editor({ ...menu, messageId }, { note: `Postado em <#${menu.channelId}>.` }));
				return;
			}

			case "delete": {
				await redrawPanel(
					interaction,
					roleMenuEditor({ menu: await menuOf(guild, menuId), confirmingDelete: true }, ownerId),
				);
				return;
			}

			case "delete-yes": {
				const menu = await menuOf(guild, menuId);
				await takeDownRoleMenu(guild, menu);
				await deleteRoleMenu(guild.id, menu.id);
				await redrawPanel(
					interaction,
					roleMenuHub(await listRoleMenus(guild.id), ownerId, `${menu.title} foi apagado.`),
				);
				return;
			}

			default:
				return;
		}
	},
});
