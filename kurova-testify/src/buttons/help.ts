import { instanceConfig } from "@config/instance";
import { defineButton } from "@core/button";
import { getPrefix } from "@database/repositories/prefixRepository";
import {
	categoryControls,
	categoryMenu,
	categoryPage,
	commandPage,
	HELP_HOME,
	helpHomeMessage,
	helpMessage,
	pagesOf,
	resolveCategory,
	resolveSurface,
} from "@lib/info";

export default defineButton({
	id: "help",
	ownerOnly: true,

	async run(interaction, context) {
		const { client, action, args } = context;
		const prefix = interaction.guildId === null ? instanceConfig().defaultPrefix : await getPrefix(interaction.guildId);
		const ownerId = args.at(-1) ?? interaction.user.id;

		if (action === "noop") return;

		if (action === "pick" && interaction.isStringSelectMenu()) {
			const surface = resolveSurface(args[0]);
			const chosen = interaction.values[0] ?? HELP_HOME;

			if (chosen === HELP_HOME) {
				await interaction.update(helpHomeMessage(client, surface, prefix, ownerId));
				return;
			}

			const category = resolveCategory(chosen);
			if (!category) return;

			await interaction.update(
				helpMessage(categoryPage(client, category, 0, surface, prefix), [
					categoryMenu(client, surface, category, ownerId),
					categoryControls(category, 0, pagesOf(client, category).length, surface, ownerId),
				]),
			);
			return;
		}

		if (action === "cat" && interaction.isButton()) {
			const surface = resolveSurface(args[0]);
			const category = resolveCategory(args[1] ?? "");
			if (!category) return;

			await interaction.update(
				helpMessage(categoryPage(client, category, 0, surface, prefix), [
					categoryMenu(client, surface, category, ownerId),
					categoryControls(category, 0, pagesOf(client, category).length, surface, ownerId),
				]),
			);
			return;
		}

		if (action === "cmd" && interaction.isButton()) {
			const surface = resolveSurface(args[0]);
			const command = client.commands.get(args[1] ?? "");
			if (!command) return;

			await interaction.update(
				helpMessage(commandPage(command, surface, prefix), [categoryMenu(client, surface, null, ownerId)]),
			);
			return;
		}

		if ((action === "page" || action === "swap") && interaction.isButton()) {
			const surface = resolveSurface(args[0]);
			const category = resolveCategory(args[1] ?? "");
			if (!category) return;

			const pages = pagesOf(client, category);
			const page = Math.min(Math.max(0, Number.parseInt(args[2] ?? "0", 10) || 0), pages.length - 1);

			await interaction.update(
				helpMessage(categoryPage(client, category, page, surface, prefix), [
					categoryMenu(client, surface, category, ownerId),
					categoryControls(category, page, pages.length, surface, ownerId),
				]),
			);
		}
	},
});
