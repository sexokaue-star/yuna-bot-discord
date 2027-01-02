import { AttachmentBuilder, MessageFlags } from "discord.js";
import { imageSize } from "image-size";
import { KV_EMOJIS } from "@config/emojis";
import { type ComponentInteraction, defineButton } from "@core/button";
import {
	applyPreset,
	buyFundoAnimado,
	buyItem,
	buyPresetSlot,
	buyRacaoPack,
	buyShopItem,
	deletePreset,
	equipFundoAnimado,
	equipShopItem,
	getAccount,
	removerBannerProprio,
	savePreset,
	setBannerProprio,
	setBioAccount,
	setCorPerfilAccount,
	toggleMostrarKurova,
	usarBannerSalvo,
	type CorCampo,
} from "@database/repositories/economyRepository";
import { fetchPicture } from "@lib/canvas";
import { formValue, modalForm, redrawPanel } from "@lib/discord";
import {
	buildProfilePayload,
	ECONOMY_SHOP_ID,
	racoesOf,
	renderShopPreview,
	renderShopPreviewCards,
	formatOldCoins,
	SHOP_ITEMS,
} from "@lib/economy";
import {
	CONFIRMAR_TTL_MS,
	estadoItem,
	filtrarItens,
	getFundoAnimado,
	itemDaCategoria,
	MAX_PRESETS,
	PACOTES_RACAO,
	PRECO_BANNER_PROPRIO,
	PRECO_SLOT_PRESET,
	validarBio,
	visualOf,
	type ShopCategory,
	type ShopFilter,
	confirmMessage,
	fundoPreviewMessage,
	normalizarSecaoLoja,
	shopHubAvisoMessage,
	shopHubMessage,
	shopTextMessage,
	tempoRestanteLoja,
	vitrineMessage,
	type ConfirmTipo,
	type ShopSection
} from "@lib/economy";

const CATEGORIAS: ShopCategory[] = ["temas", "banners", "decoracoes"];
const ROTULO: Record<ShopCategory, string> = { temas: "tema", banners: "banner", decoracoes: "decoração" };

// Confirmations already consumed (whole custom ID): the second press of the
// same confirmation finds the mark and never buys again. The repository
// updates are atomic besides; this keeps consumables (ração, itens) honest.
const confirmacoesUsadas = new Map<string, number>();

function consumirConfirmacao(chave: string, ts: number): boolean {
	const agora = Date.now();
	for (const [key, quando] of confirmacoesUsadas) {
		if (agora - quando > CONFIRMAR_TTL_MS) confirmacoesUsadas.delete(key);
	}
	if (confirmacoesUsadas.has(chave)) return false;
	confirmacoesUsadas.set(chave, ts || agora);
	return true;
}

// Pending custom banner awaiting confirmation, per user. The URL does not
// fit a custom ID, so it waits here until the confirm press revalidates it.
const bannerPendente = new Map<string, { url: string; ts: number }>();

const perfilAtualizacoes = new Map<string, number>();
const PERFIL_COOLDOWN_MS = 5_000;

function nomeDoUsuario(interaction: ComponentInteraction): string {
	return interaction.user.displayName;
}

async function mostrarHub(
	interaction: ComponentInteraction,
	secao: ShopSection,
	aviso: string | null = null,
): Promise<void> {
	const account = await getAccount(interaction.user.id);
	await redrawPanel(
		interaction,
		shopHubMessage({ account, ownerId: interaction.user.id, secao, aviso, nomeUsuario: nomeDoUsuario(interaction) }),
	);
}

async function mostrarVitrine(
	interaction: ComponentInteraction,
	categoria: ShopCategory,
	itemId: string | null,
	filtro: ShopFilter,
	aviso: string | null = null,
): Promise<void> {
	if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate().catch(() => null);
	const account = await getAccount(interaction.user.id);
	const visual = visualOf(account);
	const lista = filtrarItens(visual, categoria, filtro);
	const item = lista.find((candidate) => candidate.id === itemId) ?? lista[0] ?? null;
	let previewFileName: string | null = null;
	let files: AttachmentBuilder[] = [];
	if (item) {
		try {
			const buffer = await renderShopPreview(interaction.user, interaction.guildId, categoria, item);
			previewFileName = `vitrine-${categoria}-${item.id}.png`;
			files = [new AttachmentBuilder(buffer, { name: previewFileName })];
		} catch {
			previewFileName = null;
			files = [];
		}
	}
	const message = vitrineMessage({
		account,
		ownerId: interaction.user.id,
		categoria,
		itemId: item?.id ?? itemId,
		filtro,
		aviso,
		previewFileName,
	});
	await interaction.editReply({ ...message, files, attachments: [] }).catch(() => null);
}

async function mostrarFundo(
	interaction: ComponentInteraction,
	fundoId: string,
	aviso: string | null = null,
): Promise<void> {
	if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate().catch(() => null);
	const account = await getAccount(interaction.user.id);
	const fundo = getFundoAnimado(fundoId);
	let previewFileName: string | null = null;
	let files: AttachmentBuilder[] = [];
	if (fundo) {
		try {
			const buffer = await renderShopPreview(interaction.user, interaction.guildId, "fundos", fundo);
			const gif = buffer.toString("ascii", 0, 6) === "GIF89a";
			previewFileName = `fundo-previa-${fundo.id}.${gif ? "gif" : "png"}`;
			files = [new AttachmentBuilder(buffer, { name: previewFileName })];
		} catch {
			previewFileName = null;
			files = [];
		}
	}
	const message = fundoPreviewMessage({
		account,
		ownerId: interaction.user.id,
		fundoId,
		aviso,
		previewFileName,
	});
	await interaction.editReply({ ...message, files, attachments: [] }).catch(() => null);
}

function categoriaValida(valor: string | undefined): ShopCategory {
	return CATEGORIAS.includes(valor as ShopCategory) ? (valor as ShopCategory) : "temas";
}

function filtroValido(valor: string | undefined): ShopFilter {
	return valor === "possuidos" || valor === "disponiveis" ? valor : "todos";
}

interface BannerInfo {
	largura: number;
	altura: number;
	bytes: number;
}

async function validarBannerUrl(url: string): Promise<{ ok: true; info: BannerInfo } | { ok: false; motivo: string }> {
	if (!/^https:\/\//i.test(url)) return { ok: false, motivo: "O link precisa começar com https://" };
	const bytes = await fetchPicture(url, 10_000);
	if (!bytes) return { ok: false, motivo: "Não consegui baixar essa imagem." };
	if (bytes.byteLength > 5 * 1024 * 1024) return { ok: false, motivo: "A imagem passa de 5MB." };
	try {
		const size = imageSize(bytes);
		if (!size.width || !size.height || !["png", "jpg", "webp"].includes(size.type ?? "")) {
			return { ok: false, motivo: "A imagem precisa ser PNG, JPG ou WEBP." };
		}
		if (size.width < 800 || size.height < 200) {
			return { ok: false, motivo: `A imagem é pequena demais (${size.width}×${size.height}); o mínimo é 800×200.` };
		}
		if (size.width > 4000 || size.height > 4000) {
			return { ok: false, motivo: `A imagem é grande demais (${size.width}×${size.height}); o máximo é 4000×4000.` };
		}
		return { ok: true, info: { largura: size.width, altura: size.height, bytes: bytes.byteLength } };
	} catch {
		return { ok: false, motivo: "Não consegui ler essa imagem." };
	}
}

async function processarFonteBanner(
	interaction: ComponentInteraction,
	url: string,
	avisoExtra: string | null = null,
): Promise<void> {
	const validado = await validarBannerUrl(url);
	if (!validado.ok) {
		await mostrarHub(interaction, "pers-banner", `${KV_EMOJIS.erro} ${validado.motivo}`);
		return;
	}
	const ts = Date.now();
	bannerPendente.set(interaction.user.id, { url, ts });
	const account = await getAccount(interaction.user.id);
	const tamanho =
		validado.info.bytes >= 1024 * 1024
			? `${(validado.info.bytes / (1024 * 1024)).toFixed(2)} MB`
			: `${Math.max(1, Math.round(validado.info.bytes / 1024))} KB`;
	await redrawPanel(
		interaction,
		confirmMessage({
			account,
			ownerId: interaction.user.id,
			tipo: "banner-proprio",
			id: "banner",
			titulo: "Banner personalizado",
			descricao: `imagem ${validado.info.largura}×${validado.info.altura} (${tamanho})`,
			preco: PRECO_BANNER_PROPRIO,
			extra: `-# O banner vai para o topo do seu /perfil, no lugar do banner do tema. O saldo e o cooldown são conferidos de novo na hora de confirmar.${avisoExtra ? `\n-# ${avisoExtra}` : ""}`,
			ts,
		}),
	);
}

export default defineButton({
	id: ECONOMY_SHOP_ID,
	ownerOnly: true,

	async run(interaction, context) {
		const userId = interaction.user.id;
		const args = context.args.slice(0, -1);
		const action = context.action;

		switch (action) {
			case "perfil-atualizar": {
				const alvoId = args[0] ?? userId;
				const agora = Date.now();
				const ultima = perfilAtualizacoes.get(userId) ?? 0;
				if (agora - ultima < PERFIL_COOLDOWN_MS) {
					await interaction
						.reply({
							content: `-# Calma! Atualiza de novo em ${Math.ceil((PERFIL_COOLDOWN_MS - (agora - ultima)) / 1000)}s.`,
							flags: MessageFlags.Ephemeral,
						})
						.catch(() => null);
					return;
				}
				perfilAtualizacoes.set(userId, agora);
				if (!interaction.isMessageComponent()) return;
				await interaction.deferUpdate().catch(() => null);
				const alvo =
					alvoId === userId ? interaction.user : await interaction.client.users.fetch(alvoId).catch(() => null);
				if (!alvo) return;
				const payload = await buildProfilePayload(alvo, interaction.guildId, userId);
				await interaction.editReply({ ...payload, attachments: [] }).catch(() => null);
				return;
			}
			case "menu": {
				if (!interaction.isStringSelectMenu()) return;
				const secao = normalizarSecaoLoja(interaction.values[0] ?? "inicio");
				if (secao === "temas" || secao === "banners" || secao === "decoracoes") {
					await mostrarVitrine(interaction, secao, null, "todos");
				} else {
					await mostrarHub(interaction, secao);
				}
				return;
			}
			case "ir":
			case "atualizar": {
				const secao = normalizarSecaoLoja(args[0] ?? "inicio");
				if (secao === "temas" || secao === "banners" || secao === "decoracoes") {
					await mostrarVitrine(interaction, secao, null, "todos");
				} else {
					await mostrarHub(interaction, secao);
				}
				return;
			}
			case "vitrine-menu": {
				await mostrarHub(interaction, "inicio");
				return;
			}
			case "vitrine-nav": {
				await mostrarVitrine(interaction, categoriaValida(args[0]), args[2] ?? null, filtroValido(args[1]));
				return;
			}
			case "vitrine-filtro": {
				if (!interaction.isStringSelectMenu()) return;
				await mostrarVitrine(
					interaction,
					categoriaValida(args[0]),
					args[1] ?? null,
					filtroValido(interaction.values[0]),
				);
				return;
			}
			case "vitrine-ir": {
				if (!interaction.isStringSelectMenu()) return;
				await mostrarVitrine(
					interaction,
					categoriaValida(args[0]),
					interaction.values[0] ?? null,
					filtroValido(args[1]),
				);
				return;
			}
			case "vitrine-comprar": {
				const categoria = categoriaValida(args[0]);
				const filtro = filtroValido(args[1]);
				const item = itemDaCategoria(categoria, args[2] ?? "");
				if (!item) return;
				const account = await getAccount(userId);
				if (estadoItem(visualOf(account), categoria, item).possui) {
					await mostrarVitrine(
						interaction,
						categoria,
						item.id,
						filtro,
						`${KV_EMOJIS.erro} Você já tem ${ROTULO[categoria] === "decoração" ? "a" : "o"} ${ROTULO[categoria]} **${item.nome}** — é só usar.`,
					);
					return;
				}
				const tipo: ConfirmTipo = categoria === "temas" ? "tema" : categoria === "banners" ? "banner" : "decoracao";
				await redrawPanel(
					interaction,
					confirmMessage({
						account,
						ownerId: userId,
						tipo,
						id: `${categoria}.${item.id}.${filtro}`,
						titulo: `${item.nome} (${ROTULO[categoria]})`,
						descricao: item.descricao,
						preco: item.preco,
						ts: Date.now(),
					}),
				);
				return;
			}
			case "vitrine-usar": {
				const categoria = categoriaValida(args[0]);
				const filtro = filtroValido(args[1]);
				const item = itemDaCategoria(categoria, args[2] ?? "");
				if (!item) return;
				const res = await equipShopItem(userId, categoria, item.id);
				const rotulo = ROTULO[categoria];
				await mostrarVitrine(
					interaction,
					categoria,
					item.id,
					filtro,
					res.ok
						? `${KV_EMOJIS.sucesso} ${rotulo === "decoração" ? "Decoração" : rotulo === "banner" ? "Banner" : "Tema"} **${item.nome}** em uso! Roda o /perfil pra ver.`
						: `${KV_EMOJIS.erro} Você ainda não tem ${rotulo === "decoração" ? "a" : "o"} ${rotulo} **${item.nome}**. Compra primeiro aqui na vitrine.`,
				);
				return;
			}
			case "vitrine-previa": {
				const categoria = categoriaValida(args[0]);
				const item = itemDaCategoria(categoria, args[2] ?? "");
				if (!item || !interaction.isMessageComponent()) return;
				await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => null);
				try {
					const { perfil, saldo } = await renderShopPreviewCards(
						interaction.user,
						interaction.guildId,
						categoria,
						item,
					);
					await interaction
						.editReply({
							content: `-# Prévia de **${item.nome}** (${ROTULO[categoria]}) no seu /perfil e /saldo — nada foi aplicado de verdade.`,
							files: [
								new AttachmentBuilder(perfil.buffer, { name: perfil.gif ? "perfil-previa.gif" : "perfil-previa.png" }),
								new AttachmentBuilder(saldo, { name: "saldo-previa.png" }),
							],
						})
						.catch(() => null);
				} catch {
					await interaction
						.editReply({
							content: `-# Não consegui gerar a prévia de **${item.nome}** agora. Tente de novo em instantes.`,
						})
						.catch(() => null);
				}
				return;
			}
			case "fundo-menu": {
				if (!interaction.isStringSelectMenu()) return;
				await mostrarFundo(interaction, interaction.values[0] ?? "");
				return;
			}
			case "fundo-comprar": {
				const fundo = getFundoAnimado(args[0]);
				if (!fundo) return;
				const account = await getAccount(userId);
				if (visualOf(account).ownedFundos.includes(fundo.id)) {
					await mostrarFundo(
						interaction,
						fundo.id,
						`${KV_EMOJIS.erro} Você já tem o fundo **${fundo.nome}** — é só usar.`,
					);
					return;
				}
				await redrawPanel(
					interaction,
					confirmMessage({
						account,
						ownerId: userId,
						tipo: "fundo",
						id: fundo.id,
						titulo: fundo.nome,
						descricao: fundo.descricao,
						preco: fundo.preco,
						extra: "-# Equipar depois é grátis.",
						ts: Date.now(),
					}),
				);
				return;
			}
			case "fundo-usar": {
				const fundo = getFundoAnimado(args[0]);
				if (!fundo) return;
				const res = await equipFundoAnimado(userId, fundo.id);
				await mostrarFundo(
					interaction,
					fundo.id,
					res.ok
						? `${KV_EMOJIS.sucesso} Fundo **${fundo.nome}** em uso! Roda o /perfil pra ver.`
						: `${KV_EMOJIS.erro} Você ainda não tem o fundo **${fundo.nome}**. Compra primeiro aqui.`,
				);
				return;
			}
			case "fundo-desequipar": {
				await equipFundoAnimado(userId, null);
				await mostrarHub(interaction, "pers-fundos", `${KV_EMOJIS.sucesso} Fundo animado desequipado.`);
				return;
			}
			case "racao-comprar": {
				const pacote = PACOTES_RACAO.find((p) => p.id === args[0]);
				if (!pacote) return;
				const account = await getAccount(userId);
				const estoque = racoesOf(account);
				await redrawPanel(
					interaction,
					confirmMessage({
						account,
						ownerId: userId,
						tipo: "racao",
						id: pacote.id,
						titulo: pacote.quantidade === 1 ? "1 ração do pet" : `${pacote.quantidade} rações do pet`,
						descricao: "",
						preco: pacote.preco,
						extra: `• **Seu estoque:** **${estoque}** → **${estoque + pacote.quantidade} ${estoque + pacote.quantidade === 1 ? "ração" : "rações"}**`,
						ts: Date.now(),
					}),
				);
				return;
			}
			case "item-comprar": {
				const item = SHOP_ITEMS.find((candidate) => candidate.id === args[0]);
				if (!item) return;
				const account = await getAccount(userId);
				await redrawPanel(
					interaction,
					confirmMessage({
						account,
						ownerId: userId,
						tipo: "item",
						id: item.id,
						titulo: item.name,
						descricao: item.description,
						preco: item.price,
						ts: Date.now(),
					}),
				);
				return;
			}
			case "preset-slot": {
				const account = await getAccount(userId);
				const visual = visualOf(account);
				await redrawPanel(
					interaction,
					confirmMessage({
						account,
						ownerId: userId,
						tipo: "slot",
						id: "slot",
						titulo: "Slot extra de preset",
						descricao: "",
						preco: PRECO_SLOT_PRESET,
						extra: `• **Slots de preset:** **${visual.limitePresets}** → **${visual.limitePresets + 1}** (máximo de ${MAX_PRESETS})`,
						ts: Date.now(),
					}),
				);
				return;
			}
			case "confirmar": {
				const tiposValidos: ConfirmTipo[] = [
					"tema",
					"banner",
					"decoracao",
					"fundo",
					"racao",
					"item",
					"slot",
					"banner-proprio",
				];
				if (!tiposValidos.includes((args[0] ?? "") as ConfirmTipo)) {
					await mostrarHub(interaction, "inicio");
					return;
				}
				const tipo = (args[0] ?? "") as ConfirmTipo;
				const id = args[1] ?? "";
				const ts = Number(args[2] ?? 0);
				const chave = `${tipo}:${id}:${ts}:${userId}`;
				if (!ts || Date.now() - ts > CONFIRMAR_TTL_MS || !consumirConfirmacao(chave, ts)) {
					await redrawPanel(
						interaction,
						shopTextMessage(
							`${KV_EMOJIS.relogio} Esta confirmação expirou ou já foi usada. Abre a /loja de novo para comprar.`,
							userId,
						),
					);
					return;
				}
				if (tipo === "tema" || tipo === "banner" || tipo === "decoracao") {
					const [categoriaRaw, itemId, filtroRaw] = id.split(".");
					const categoria = categoriaValida(categoriaRaw);
					const filtro = filtroValido(filtroRaw);
					const item = itemDaCategoria(categoria, itemId ?? "");
					if (!item) return;
					const res = await buyShopItem(userId, categoria, item.id);
					if (!res.ok) {
						await mostrarVitrine(
							interaction,
							categoria,
							item.id,
							filtro,
							res.motivo === "ja_possui"
								? `${KV_EMOJIS.erro} Você já tem ${ROTULO[categoria] === "decoração" ? "a" : "o"} ${ROTULO[categoria]} **${item.nome}**! Nada foi cobrado de novo.`
								: `${KV_EMOJIS.erro} ${ROTULO[categoria] === "decoração" ? "A" : "O"} ${ROTULO[categoria]} **${item.nome}** custa **${formatOldCoins(item.preco)} moedas** e você só tem **${formatOldCoins(res.saldo)}** na carteira. Nada foi cobrado.`,
						);
						return;
					}
					await redrawPanel(
						interaction,
						shopTextMessage(
							`${KV_EMOJIS.sucesso} Você comprou ${ROTULO[categoria] === "decoração" ? "a" : "o"} ${ROTULO[categoria]} **${item.nome}** por **${formatOldCoins(item.preco)} moedas**!\nSua carteira agora tem **${formatOldCoins(res.account.wallet)} moedas**. Usa o botão Usar para equipar.`,
							userId,
							categoria,
							{ label: "Usar agora", action: "vitrine-usar", args: [categoria, filtro, item.id] },
						),
					);
					return;
				}
				if (tipo === "fundo") {
					const fundo = getFundoAnimado(id);
					if (!fundo) return;
					const res = await buyFundoAnimado(userId, fundo.id);
					if (!res.ok) {
						await mostrarFundo(
							interaction,
							fundo.id,
							res.motivo === "ja_possui"
								? `${KV_EMOJIS.erro} Você já tem o fundo **${fundo.nome}**! Nada foi cobrado de novo.`
								: `${KV_EMOJIS.erro} O fundo **${fundo.nome}** custa **${formatOldCoins(fundo.preco)} moedas** e você só tem **${formatOldCoins(res.saldo)}** na carteira. Nada foi cobrado.`,
						);
						return;
					}
					await redrawPanel(
						interaction,
						shopTextMessage(
							`${KV_EMOJIS.sucesso} Você comprou o fundo **${fundo.nome}** por **${formatOldCoins(fundo.preco)} moedas**!\nSua carteira agora tem **${formatOldCoins(res.account.wallet)} moedas**.`,
							userId,
							"pers-fundos",
							{ label: "Equipar agora", action: "fundo-usar", args: [fundo.id] },
						),
					);
					return;
				}
				if (tipo === "racao") {
					const pacote = PACOTES_RACAO.find((p) => p.id === id);
					if (!pacote) return;
					const res = await buyRacaoPack(userId, pacote.id);
					if (!res.ok) {
						await mostrarHub(
							interaction,
							"racao",
							`${KV_EMOJIS.erro} Esse pacote custa **${formatOldCoins(pacote.preco)} moedas** e você só tem **${formatOldCoins(res.saldo)}** na carteira. Nada foi cobrado.`,
						);
						return;
					}
					await mostrarHub(
						interaction,
						"racao",
						`${KV_EMOJIS.sucesso} Você comprou **${pacote.quantidade} ${pacote.quantidade === 1 ? "ração" : "rações"}** por **${formatOldCoins(pacote.preco)} moedas**! Estoque: **${racoesOf(res.account)}**.`,
					);
					return;
				}
				if (tipo === "item") {
					const item = SHOP_ITEMS.find((candidate) => candidate.id === id);
					if (!item) return;
					const account = await buyItem(userId, item.id, item.price);
					if (!account) {
						const current = await getAccount(userId);
						await mostrarHub(
							interaction,
							"inventario",
							`${KV_EMOJIS.erro} **${item.name}** custa **${formatOldCoins(item.price)} moedas** e você só tem **${formatOldCoins(current.wallet)}** na carteira. Nada foi cobrado.`,
						);
						return;
					}
					await mostrarHub(
						interaction,
						"inventario",
						`${KV_EMOJIS.sucesso} Você comprou **${item.name}** por **${formatOldCoins(item.price)} moedas**!`,
					);
					return;
				}
				if (tipo === "slot") {
					const res = await buyPresetSlot(userId);
					if (!res.ok) {
						await mostrarHub(
							interaction,
							"presets",
							res.motivo === "limite_maximo"
								? `${KV_EMOJIS.erro} Você já está no máximo de **${MAX_PRESETS} presets**. Nada foi cobrado.`
								: `${KV_EMOJIS.erro} O slot custa **${formatOldCoins(PRECO_SLOT_PRESET)} moedas** e você só tem **${formatOldCoins(res.saldo)}** na carteira. Nada foi cobrado.`,
						);
						return;
					}
					await mostrarHub(
						interaction,
						"presets",
						`${KV_EMOJIS.sucesso} Slot de preset comprado por **${formatOldCoins(PRECO_SLOT_PRESET)} moedas**! Agora você pode ter até **${visualOf(res.account).limitePresets} presets**.\nSua carteira agora tem **${formatOldCoins(res.account.wallet)} moedas**.`,
					);
					return;
				}
				{
					const pendente = bannerPendente.get(userId);
					if (pendente?.ts !== ts) {
						await mostrarHub(
							interaction,
							"pers-banner",
							`${KV_EMOJIS.relogio} Esta confirmação expirou. Envie o banner novamente pela /loja, em Personalizados.`,
						);
						return;
					}
					bannerPendente.delete(userId);
					if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate().catch(() => null);
					const validado = await validarBannerUrl(pendente.url);
					if (!validado.ok) {
						await mostrarHub(
							interaction,
							"pers-banner",
							`${KV_EMOJIS.erro} Essa imagem não vale mais — manda outra pela /loja, em Personalizados.`,
						);
						return;
					}
					const res = await setBannerProprio(userId, pendente.url);
					if (!res.ok) {
						await mostrarHub(
							interaction,
							"pers-banner",
							res.motivo === "cooldown"
								? `${KV_EMOJIS.relogio} Calma! Você só pode trocar o banner de novo em **${tempoRestanteLoja(res.faltaMs ?? 0)}**. Nada foi cobrado.`
								: `${KV_EMOJIS.erro} O banner custa **${formatOldCoins(PRECO_BANNER_PROPRIO)} moedas** e você só tem **${formatOldCoins(res.account.wallet)}** na carteira. Nada foi cobrado.`,
						);
						return;
					}
					await mostrarHub(
						interaction,
						"pers-banner",
						`${KV_EMOJIS.sucesso} Banner definido! Ele já está no topo do seu /perfil.\nSua carteira agora tem **${formatOldCoins(res.account.wallet)} moedas**.`,
					);
					return;
				}
			}
			case "cancelar": {
				const tipo = args[0] ?? "";
				const id = args[1] ?? "";
				if (tipo === "tema" || tipo === "banner" || tipo === "decoracao") {
					const [categoriaRaw, itemId, filtroRaw] = id.split(".");
					await mostrarVitrine(
						interaction,
						categoriaValida(categoriaRaw),
						itemId ?? null,
						filtroValido(filtroRaw),
						"Cancelado — nada foi cobrado.",
					);
				} else if (tipo === "fundo") {
					await mostrarFundo(interaction, id, "Cancelado — nada foi cobrado.");
				} else if (tipo === "racao") {
					await mostrarHub(interaction, "racao", "Cancelado — nada foi cobrado.");
				} else if (tipo === "slot") {
					await mostrarHub(interaction, "presets", "Cancelado — nada foi cobrado.");
				} else if (tipo === "banner-proprio") {
					bannerPendente.delete(userId);
					await mostrarHub(interaction, "pers-banner", "Cancelado — nada foi cobrado e o seu banner continua o mesmo.");
				} else {
					await mostrarHub(interaction, "inventario", "Cancelado — nada foi cobrado.");
				}
				return;
			}
			case "yuna": {
				const account = await toggleMostrarKurova(userId);
				await mostrarHub(
					interaction,
					"pers-geral",
					`${KV_EMOJIS.sucesso} Corvo no fundo dos cartões: **${visualOf(account).mostrarKurova ? "ligado" : "desligado"}**.`,
				);
				return;
			}
			case "bio": {
				if (!interaction.isMessageComponent()) return;
				const account = await getAccount(userId);
				await interaction.showModal(
					modalForm({
						id: ECONOMY_SHOP_ID,
						action: "bio-modal",
						args: [userId],
						title: "Bio do perfil",
						fields: [
							{
								id: "texto",
								label: "Sua frase (até 100 caracteres)",
								maxLength: 100,
								...(visualOf(account).bio ? { value: visualOf(account).bio! } : {}),
								placeholder: "Uma frase sobre você",
							},
						],
					}),
				);
				return;
			}
			case "bio-modal": {
				const resultado = validarBio(formValue(interaction, "texto"));
				if (!resultado.ok) {
					const motivos = {
						bio_vazia: "Escreva um texto para a sua bio.",
						bio_longa: "A bio tem no máximo 100 caracteres.",
						bio_proibida: "A bio não pode ter @everyone, @here nem links.",
					};
					await mostrarHub(interaction, "pers-geral", `${KV_EMOJIS.erro} ${motivos[resultado.motivo]}`);
					return;
				}
				await setBioAccount(userId, resultado.bio);
				await mostrarHub(interaction, "pers-geral", `${KV_EMOJIS.sucesso} Bio definida: “${resultado.bio}”`);
				return;
			}
			case "bio-remover": {
				await setBioAccount(userId, null);
				await mostrarHub(
					interaction,
					"pers-geral",
					`${KV_EMOJIS.sucesso} Bio removida! Seu /perfil voltou a mostrar a frase padrão.`,
				);
				return;
			}
			case "corfundo":
			case "corbarra":
			case "corcirculo": {
				if (!interaction.isStringSelectMenu()) return;
				const campo: CorCampo = action === "corfundo" ? "corFundo" : action === "corbarra" ? "corBarra" : "corCirculo";
				const secao: ShopSection = campo === "corFundo" ? "pers-corfundo" : "pers-cores";
				const res = await setCorPerfilAccount(userId, campo, interaction.values[0] ?? "padrao");
				await mostrarHub(
					interaction,
					secao,
					res.ok
						? `${KV_EMOJIS.sucesso} Cor atualizada! Roda o /perfil pra ver.`
						: res.motivo === "cooldown"
							? `${KV_EMOJIS.relogio} Calma! Você só pode trocar essa cor de novo em **${tempoRestanteLoja(res.faltaMs ?? 0)}**.`
							: `${KV_EMOJIS.erro} Essa cor não existe.`,
				);
				return;
			}
			case "preset-salvar": {
				if (!interaction.isMessageComponent()) return;
				await interaction.showModal(
					modalForm({
						id: ECONOMY_SHOP_ID,
						action: "preset-modal",
						args: [userId],
						title: "Salvar preset",
						fields: [
							{
								id: "nome",
								label: "Nome do preset (2 a 24 caracteres)",
								maxLength: 24,
								placeholder: "Ex.: Preto premium",
							},
						],
					}),
				);
				return;
			}
			case "preset-modal": {
				const nome = formValue(interaction, "nome").trim();
				const res = await savePreset(userId, nome);
				await mostrarHub(
					interaction,
					"presets",
					res.ok
						? `${KV_EMOJIS.sucesso} Preset **${nome}** salvo com o seu visual atual!`
						: res.motivo === "nome_invalido"
							? `${KV_EMOJIS.erro} O nome do preset precisa ter de 2 a 24 caracteres, sem @ nem links.`
							: `${KV_EMOJIS.erro} Sem slot livre — compre um slot extra para salvar mais presets.`,
				);
				return;
			}
			case "preset-aplicar": {
				if (!interaction.isStringSelectMenu()) return;
				const res = await applyPreset(userId, interaction.values[0] ?? "");
				const nomes: Record<string, string> = {
					tema: "tema",
					banner: "banner",
					decoracao: "decoração",
					fundoAnimado: "fundo animado",
				};
				await mostrarHub(
					interaction,
					"presets",
					res.ok
						? `${KV_EMOJIS.sucesso} Preset aplicado! Roda o /perfil pra ver.` +
								(res.ignorados.length > 0
									? `\n-# Ignorado (você não possui mais): ${res.ignorados.map((i) => nomes[i] ?? i).join(", ")}.`
									: "")
						: `${KV_EMOJIS.erro} Esse preset não existe mais.`,
				);
				return;
			}
			case "preset-excluir": {
				if (!interaction.isStringSelectMenu()) return;
				await deletePreset(userId, interaction.values[0] ?? "");
				await mostrarHub(interaction, "presets", `${KV_EMOJIS.sucesso} Preset excluído.`);
				return;
			}
			case "banner-url": {
				if (!interaction.isMessageComponent()) return;
				await interaction.showModal(
					modalForm({
						id: ECONOMY_SHOP_ID,
						action: "banner-modal",
						args: [userId],
						title: "Banner por link",
						fields: [
							{
								id: "url",
								label: "Link direto da imagem",
								maxLength: 500,
								placeholder: "https://exemplo.com/banner.png",
							},
						],
					}),
				);
				return;
			}
			case "banner-modal": {
				if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate().catch(() => null);
				await processarFonteBanner(interaction, formValue(interaction, "url").trim());
				return;
			}
			case "banner-enviar": {
				const channel = interaction.channel;
				await redrawPanel(
					interaction,
					shopHubAvisoMessage(
						`${KV_EMOJIS.camera} Manda a imagem aqui no chat em até **60 segundos** — assim que eu reconhecer a imagem, **apago a sua mensagem** e mostro a confirmação.\n-# PNG, JPG ou WEBP, até 5MB, no mínimo 800×200.`,
						userId,
						"pers-banner",
					),
				);
				if (!channel || !("createMessageCollector" in channel)) {
					await mostrarHub(
						interaction,
						"pers-banner",
						`${KV_EMOJIS.erro} Não consegui abrir o envio aqui — tenta pelo botão Usar URL.`,
					);
					return;
				}
				const coletor = channel.createMessageCollector({
					filter: (message) => message.author.id === userId && message.attachments.size > 0,
					max: 1,
					time: 60_000,
				});
				coletor.on("collect", (message) => {
					void (async () => {
						const anexo = message.attachments.first();
						if (!anexo) return;
						let aviso: string | null = null;
						try {
							await message.delete();
						} catch {
							aviso = "Não consegui apagar a sua mensagem (falta permissão), mas a imagem foi reconhecida.";
						}
						await processarFonteBanner(interaction, anexo.url, aviso);
					})();
				});
				coletor.on("end", (coletadas) => {
					if (coletadas.size > 0) return;
					void mostrarHub(
						interaction,
						"pers-banner",
						`${KV_EMOJIS.relogio} Tempo esgotado — nenhuma imagem chegou em 60 segundos. Tenta de novo pelo botão Enviar imagem.`,
					).catch(() => null);
				});
				return;
			}
			case "banner-remover": {
				const before = await getAccount(userId);
				if (!visualOf(before).bannerAtivo) {
					await mostrarHub(
						interaction,
						"pers-banner",
						`${KV_EMOJIS.erro} Você não tem nenhum banner personalizado ativo.`,
					);
					return;
				}
				await removerBannerProprio(userId);
				await mostrarHub(interaction, "pers-banner", `${KV_EMOJIS.sucesso} Banner personalizado removido.`);
				return;
			}
			case "banner-usar": {
				const res = await usarBannerSalvo(userId);
				await mostrarHub(
					interaction,
					"pers-banner",
					res.ok
						? `${KV_EMOJIS.sucesso} Seu banner personalizado está em uso! Roda o /perfil pra ver.`
						: `${KV_EMOJIS.erro} Você não tem nenhum banner salvo para usar.`,
				);
				return;
			}
			default:
				return;
		}
	},
});
