import { ButtonStyle } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { customId } from "@core/button";
import type { EconomyAccount } from "@database/models/economy.schema";
import { button, option, row, select } from "@lib/discord/components.util";
import { container, containerMessage, divider, gallery, text } from "@lib/discord/containers.util";
import type { ContainerMessage, ContainerPart } from "@lib/discord/discord.types";
import { inventoryQty, SHOP_ITEMS } from "@lib/economy/economy.util";
import { formatOldCoins } from "@lib/economy/oldCanvas.util";
import { ECONOMY_SHOP_ID, racoesOf } from "@lib/economy/profileCard.util";
import {
	CORES_FUNDO,
	CORES_PERFIL,
	estadoItem,
	filtrarItens,
	FUNDOS_ANIMADOS,
	getFundoAnimado,
	MAX_PRESETS,
	nomeCorFundo,
	nomeCorPerfil,
	PACOTES_RACAO,
	PRECO_BANNER_PROPRIO,
	PRECO_SLOT_PRESET,
	PRESETS_GRATIS,
	resumoVisualPreset,
	rotuloBannerEquipado,
	rotuloDecoracaoEquipada,
	statusBannerPersonalizado,
	visualOf,
	type ShopCategory,
	type ShopFilter,
	type ShopItem,
	type ShopVisual,
} from "@lib/economy/shopCatalog.util";

export type ShopSection =
	| "inicio"
	| "temas"
	| "banners"
	| "decoracoes"
	| "pers-geral"
	| "pers-fundos"
	| "pers-banner"
	| "pers-corfundo"
	| "pers-cores"
	| "presets"
	| "inventario"
	| "racao";

export const SECOES_LOJA: Record<string, { label: string; descricao: string; emoji: string }> = {
	inicio: { label: "Início", descricao: "Boas-vindas e categorias da loja", emoji: KV_EMOJIS.presente },
	temas: { label: "Temas", descricao: "Temas para os seus cartões", emoji: KV_EMOJIS.config },
	banners: { label: "Banners", descricao: "Banners prontos para o /perfil", emoji: KV_EMOJIS.camera },
	decoracoes: { label: "Decorações", descricao: "Enfeites para os seus cartões", emoji: KV_EMOJIS.estrela },
	personalizados: {
		label: "Personalizados",
		descricao: "Fundos, banner próprio, cores e bio",
		emoji: KV_EMOJIS.diamante,
	},
	presets: { label: "Presets", descricao: "Salve e reaplique seu visual inteiro", emoji: KV_EMOJIS.presente },
	inventario: { label: "Meu inventário", descricao: "Tudo que você já tem", emoji: KV_EMOJIS.formulario },
	racao: { label: "Ração do pet", descricao: "Comida para alimentar seu pet", emoji: KV_EMOJIS.coracao },
};

const ALIAS_SECOES: Record<string, ShopSection> = {
	comprar: "temas",
	fundos: "pers-fundos",
	banner: "pers-banner",
	corfundo: "pers-corfundo",
	cores: "pers-cores",
	personalizados: "pers-geral",
};

export function normalizarSecaoLoja(secao: string): ShopSection {
	if (secao.startsWith("pers-")) return secao as ShopSection;
	if (ALIAS_SECOES[secao]) return ALIAS_SECOES[secao];
	if (SECOES_LOJA[secao]) return secao as ShopSection;
	return "inicio";
}

function categoriaDaSecao(secao: ShopSection): string {
	return secao.startsWith("pers-") ? "personalizados" : secao;
}

function emojiDeItem(item: ShopItem): string {
	return (KV_EMOJIS as Record<string, string>)[item.emoji] ?? KV_EMOJIS.presente;
}

function menuLoja(ownerId: string, secao: ShopSection) {
	const categoria = categoriaDaSecao(secao);
	return row(
		select({
			id: customId(ECONOMY_SHOP_ID, "menu", ownerId),
			placeholder: "Selecione uma categoria",
			options: Object.entries(SECOES_LOJA).map(([valor, s]) =>
				option({
					label: s.label,
					value: valor,
					description: s.descricao,
					emoji: s.emoji,
					selected: valor === categoria,
				}),
			),
		}),
	);
}

function botaoAtualizar(ownerId: string, secao: ShopSection) {
	return button({
		id: customId(ECONOMY_SHOP_ID, "atualizar", secao, ownerId),
		label: "Atualizar",
		emoji: KV_EMOJIS.relogio,
	});
}

function botaoIr(ownerId: string, secao: string, label: string, emoji: string) {
	return button({ id: customId(ECONOMY_SHOP_ID, "ir", secao, ownerId), label, emoji });
}

function subtituloSecao(
	secao: ShopSection,
	account: EconomyAccount,
	visual: ShopVisual,
	nomeUsuario: string | null,
): string {
	const saldo = `Sua carteira: **${formatOldCoins(account.wallet)} moedas**`;
	if (secao === "inicio") {
		const quem = nomeUsuario ? `**${nomeUsuario}**` : "você";
		return `Bem-vindo(a) à loja, ${quem}! Aqui você deixa seus cartões com a sua cara.\n${saldo}`;
	}
	if (secao === "temas" || secao === "banners" || secao === "decoracoes") {
		return `${SECOES_LOJA[secao]?.label} um por um, com prévia no seu /perfil e /saldo antes de comprar.\n${saldo}`;
	}
	if (secao === "pers-geral") {
		return `Seu visual do seu jeito: fundos animados, banner próprio, cores, corvo e bio.\n${saldo}`;
	}
	if (secao === "pers-fundos") {
		const equipado = getFundoAnimado(visual.fundoAnimadoEquipado);
		return `Fundo animado atrás do seu /perfil — pague com a carteira e o fundo é seu para sempre.\n${saldo} • **Equipado:** **${equipado ? equipado.nome : "nenhum"}**`;
	}
	if (secao === "pers-banner") {
		return `Banner personalizado do seu /perfil — **${formatOldCoins(PRECO_BANNER_PROPRIO)} moedas** por mudança, cooldown de 1h.`;
	}
	if (secao === "pers-corfundo") {
		return `Cor do fundo do seu /perfil — grátis, cooldown de 5 min.\n**Atual:** **${nomeCorFundo(visual.corFundo)}**`;
	}
	if (secao === "pers-cores") {
		return "Cor da barra de XP e do círculo do avatar do seu /perfil — grátis, cooldown de 5 min em cada uma.";
	}
	if (secao === "presets") {
		return `Presets guardam seu visual inteiro (tema, banner, decoração, cores) para reaplicar num clique.\n${saldo} • **Slots:** **${visual.presets.length}/${visual.limitePresets}**`;
	}
	if (secao === "inventario") {
		return "Tudo que você já tem — tema, banner, decoração, cores, corvo, bio, itens, rações e presets.";
	}
	return `Ração para alimentar seu pet no /pet — pague com a carteira.\n${saldo} • **Rações:** **${racoesOf(account)}**`;
}

export interface ShopHubState {
	account: EconomyAccount;
	ownerId: string;
	secao: ShopSection;
	aviso?: string | null;
	nomeUsuario?: string | null;
}

/** The old /loja hub: title, category menu always visible, then the section. Ephemeral at the call site. */
export function shopHubMessage(state: ShopHubState): ContainerMessage {
	const { account, ownerId, secao } = state;
	const visual = visualOf(account);
	const aviso = state.aviso ? `\n${state.aviso}` : "";
	const parts: ContainerPart[] = [
		text(`# ${KV_EMOJIS.presente} Loja da Kurova`),
		text(subtituloSecao(secao, account, visual, state.nomeUsuario ?? null)),
		menuLoja(ownerId, secao),
		divider(),
	];

	if (secao === "inicio") {
		const linhas = Object.entries(SECOES_LOJA)
			.filter(([valor]) => valor !== "inicio")
			.map(([, s]) => `• **${s.label}** — ${s.descricao.toLowerCase()}.`);
		parts.push(
			text(
				`${linhas.join("\n")}\n-# Escolha uma categoria no menu acima. Temas, banners e decorações abrem um por vez, com prévia nos seus cartões.${aviso}`,
			),
			row(botaoAtualizar(ownerId, "inicio")),
		);
	} else if (secao === "temas" || secao === "banners" || secao === "decoracoes") {
		const s = SECOES_LOJA[secao];
		parts.push(
			text(
				`• **${s?.label}** — ${s?.descricao.toLowerCase()}.\n◦ Cada item abre com prévia no seu /perfil e /saldo, preço e situação — navegue com as setas, filtre ou vá direto pelo menu.\n-# Se a vitrine não abrir, toque em Atualizar ou escolha a categoria de novo no menu acima.${aviso}`,
			),
			row(botaoAtualizar(ownerId, secao)),
		);
	} else if (secao === "pers-geral") {
		parts.push(
			text(
				`• **Fundo animado:** **${getFundoAnimado(visual.fundoAnimadoEquipado)?.nome ?? "nenhum"}**\n` +
					`• **Banner:** **${rotuloBannerEquipado(visual)}**\n` +
					`  ◦ Personalizado: ${statusBannerPersonalizado(visual)}\n` +
					`• **Cor de fundo:** **${nomeCorFundo(visual.corFundo)}**\n` +
					`• **Cor da barra de XP:** **${nomeCorPerfil(visual.corBarra)}**\n` +
					`• **Cor do círculo do avatar:** **${nomeCorPerfil(visual.corCirculo)}**\n` +
					`• **Corvo no fundo dos cartões:** **${visual.mostrarKurova ? "ligado" : "desligado"}**\n` +
					`• **Bio:** ${visual.bio ? `“${visual.bio}”` : "nenhuma (o /perfil mostra a frase padrão)"}${aviso}`,
			),
			row(
				botaoIr(ownerId, "pers-fundos", "Fundos animados", KV_EMOJIS.diamante),
				botaoIr(ownerId, "pers-banner", "Banner próprio", KV_EMOJIS.camera),
				botaoIr(ownerId, "pers-corfundo", "Cor de fundo", KV_EMOJIS.config),
				botaoIr(ownerId, "pers-cores", "Cores do perfil", KV_EMOJIS.config),
			),
			row(
				button({
					id: customId(ECONOMY_SHOP_ID, "yuna", ownerId),
					label: visual.mostrarKurova ? "Tirar o corvo do fundo" : "Colocar o corvo no fundo",
					emoji: KV_EMOJIS.config,
					style: ButtonStyle.Primary,
				}),
				button({
					id: customId(ECONOMY_SHOP_ID, "bio", ownerId),
					label: "Definir bio",
					emoji: KV_EMOJIS.canal,
				}),
				button({
					id: customId(ECONOMY_SHOP_ID, "bio-remover", ownerId),
					label: "Remover bio",
					emoji: KV_EMOJIS.erro,
					style: ButtonStyle.Danger,
					disabled: !visual.bio,
				}),
				botaoAtualizar(ownerId, "pers-geral"),
			),
		);
	} else if (secao === "pers-fundos") {
		parts.push(
			text(
				`• Fundo animado atrás do seu /perfil — compre uma vez e o fundo é seu para sempre; equipar e desequipar é grátis, um por vez.\n-# Escolha um fundo no menu para ver a prévia animada no seu /perfil antes de comprar. Banner, tema e cores continuam por cima; sem fundo equipado, o /perfil volta ao normal.${aviso}`,
			),
			menuFundos(ownerId, visual),
			row(
				button({
					id: customId(ECONOMY_SHOP_ID, "fundo-desequipar", ownerId),
					label: "Desequipar",
					emoji: KV_EMOJIS.erro,
					disabled: !visual.fundoAnimadoEquipado,
				}),
				botaoAtualizar(ownerId, "pers-fundos"),
			),
		);
	} else if (secao === "pers-banner") {
		const ultimo = account.lastBannerChangeAt?.getTime() ?? null;
		const faltaMs = ultimo === null ? 0 : ultimo + 60 * 60 * 1000 - Date.now();
		const linhaCooldown =
			faltaMs <= 0 ? "Você pode trocar o banner agora." : `Troca de novo em: **${tempoRestanteLoja(faltaMs)}**`;
		parts.push(
			text(
				`• **Banner personalizado:** **${statusBannerPersonalizado(visual)}**\n` +
					`• **Preço por mudança:** **${formatOldCoins(PRECO_BANNER_PROPRIO)} moedas**\n` +
					`  ◦ Cooldown de 1h — ${linhaCooldown}\n` +
					`• **Sua carteira:** **${formatOldCoins(account.wallet)} moedas**${aviso}`,
			),
			row(
				button({
					id: customId(ECONOMY_SHOP_ID, "banner-enviar", ownerId),
					label: "Enviar imagem",
					emoji: KV_EMOJIS.camera,
					style: ButtonStyle.Primary,
				}),
				button({
					id: customId(ECONOMY_SHOP_ID, "banner-url", ownerId),
					label: "Usar URL",
					emoji: KV_EMOJIS.servidor,
				}),
				button({
					id: customId(ECONOMY_SHOP_ID, "banner-remover", ownerId),
					label: "Remover banner",
					emoji: KV_EMOJIS.erro,
					style: ButtonStyle.Danger,
					disabled: !visual.bannerAtivo,
				}),
				button({
					id: customId(ECONOMY_SHOP_ID, "banner-usar", ownerId),
					label: "Usar meu banner",
					emoji: KV_EMOJIS.relogio,
					disabled: !visual.bannerUrl || visual.bannerAtivo,
				}),
				botaoAtualizar(ownerId, "pers-banner"),
			),
		);
	} else if (secao === "pers-corfundo") {
		parts.push(
			text(
				`• **Cor atual:** **${nomeCorFundo(visual.corFundo)}**\n-# Só o fundo do cartão muda — o banner (tema ou personalizado), as pílulas e os textos continuam iguais. Trocar é grátis, com cooldown de 5 min. Voltar ao padrão do tema também é grátis e não entra no cooldown.${aviso}`,
			),
			row(
				select({
					id: customId(ECONOMY_SHOP_ID, "corfundo", ownerId),
					placeholder: "Escolha a cor do fundo do seu /perfil",
					options: [
						option({
							label: "Padrão do tema",
							value: "padrao",
							description: "O fundo do tema equipado",
							emoji: KV_EMOJIS.relogio,
							selected: !visual.corFundo,
						}),
						...CORES_FUNDO.map((cor) =>
							option({
								label: cor.nome,
								value: cor.id,
								description: `${cor.descricao} (${cor.hex})`,
								emoji: KV_EMOJIS.config,
								selected: visual.corFundo?.toLowerCase() === cor.hex.toLowerCase(),
							}),
						),
					],
				}),
			),
			row(botaoAtualizar(ownerId, "pers-corfundo")),
		);
	} else if (secao === "pers-cores") {
		const menuCor = (campo: "corBarra" | "corCirculo", rotulo: string, atual: string | null) =>
			row(
				select({
					id: customId(ECONOMY_SHOP_ID, campo === "corBarra" ? "corbarra" : "corcirculo", ownerId),
					placeholder: `Escolha a cor da ${rotulo} do seu /perfil`,
					options: [
						option({
							label: "Padrão do tema",
							value: "padrao",
							description: "Segue a cor do tema equipado",
							emoji: KV_EMOJIS.relogio,
							selected: !atual,
						}),
						...CORES_PERFIL.map((cor) =>
							option({
								label: cor.nome,
								value: cor.id,
								description: `${cor.descricao} (${cor.hex})`,
								emoji: KV_EMOJIS.config,
								selected: atual?.toLowerCase() === cor.hex.toLowerCase(),
							}),
						),
					],
				}),
			);
		parts.push(
			text(
				`• **Cor da barra de XP:** **${nomeCorPerfil(visual.corBarra)}**\n• **Cor do círculo do avatar:** **${nomeCorPerfil(visual.corCirculo)}**\n-# A cor escolhida vence a do tema e fica mesmo trocando de tema. Trocar é grátis, com cooldown de 5 min em cada uma. Voltar ao padrão do tema também é grátis e não entra no cooldown.${aviso}`,
			),
			menuCor("corBarra", "barra de XP", visual.corBarra),
			menuCor("corCirculo", "círculo do avatar", visual.corCirculo),
			row(botaoAtualizar(ownerId, "pers-cores")),
		);
	} else if (secao === "presets") {
		const linhas = [
			`• **Slots:** **${visual.presets.length}/${visual.limitePresets}** usados`,
			`  ◦ ${PRESETS_GRATIS} grátis • slot extra: **${formatOldCoins(PRECO_SLOT_PRESET)} moedas** (máximo de ${MAX_PRESETS})`,
		];
		if (visual.presets.length === 0) {
			linhas.push(
				"• Nenhum preset salvo ainda.",
				"  ◦ Monte um visual que você gosta (tema, banner, decoração, cores) e toque em **Salvar visual atual** — depois é um clique para voltar a ele quando quiser.",
			);
		} else {
			for (const preset of visual.presets) {
				linhas.push(`• **${preset.nome}**`, `  ◦ ${resumoVisualPreset(preset.visual)}`);
			}
		}
		parts.push(text(linhas.join("\n") + aviso));
		if (visual.presets.length > 0) {
			const opcoes = (descricao: string) =>
				visual.presets.map((preset) =>
					option({
						label: preset.nome,
						value: preset.id,
						description: `${descricao}: ${resumoVisualPreset(preset.visual)}`,
						emoji: KV_EMOJIS.presente,
					}),
				);
			parts.push(
				row(
					select({
						id: customId(ECONOMY_SHOP_ID, "preset-aplicar", ownerId),
						placeholder: "Aplicar um preset",
						options: opcoes("Aplicar"),
					}),
				),
				row(
					select({
						id: customId(ECONOMY_SHOP_ID, "preset-excluir", ownerId),
						placeholder: "Excluir um preset",
						options: opcoes("Excluir"),
					}),
				),
			);
		}
		parts.push(
			row(
				button({
					id: customId(ECONOMY_SHOP_ID, "preset-salvar", ownerId),
					label: "Salvar visual atual",
					emoji: KV_EMOJIS.sucesso,
					style: ButtonStyle.Primary,
					disabled: visual.presets.length >= visual.limitePresets,
				}),
				button({
					id: customId(ECONOMY_SHOP_ID, "preset-slot", ownerId),
					label: `Comprar slot (${formatOldCoins(PRECO_SLOT_PRESET)})`,
					emoji: KV_EMOJIS.presente,
					disabled: visual.limitePresets >= MAX_PRESETS,
				}),
				botaoAtualizar(ownerId, "presets"),
			),
		);
	} else if (secao === "inventario") {
		const temasPossuidos = visual.ownedThemes.length + 1;
		const itensLinhas = SHOP_ITEMS.map((item) => {
			const qtd = inventoryQty(account.inventory, item.id);
			return `  ◦ **${item.name}** × ${qtd} — ${item.description} (${formatOldCoins(item.price)} moedas)`;
		});
		parts.push(
			text(
				`• **Tema em uso:** **${visual.tema.nome}**\n` +
					`  ◦ ${temasPossuidos} ${temasPossuidos === 1 ? "tema possuído" : "temas possuídos"} de 20\n` +
					`• **Banner em uso:** **${rotuloBannerEquipado(visual)}**\n` +
					`  ◦ ${visual.ownedBanners.length} ${visual.ownedBanners.length === 1 ? "banner pronto comprado" : "banners prontos comprados"} • personalizado: ${statusBannerPersonalizado(visual)}\n` +
					`• **Decoração em uso:** **${rotuloDecoracaoEquipada(visual)}**\n` +
					`  ◦ ${visual.ownedDecoracoes.length} ${visual.ownedDecoracoes.length === 1 ? "decoração comprada" : "decorações compradas"}\n` +
					`• **Fundo animado:** **${getFundoAnimado(visual.fundoAnimadoEquipado)?.nome ?? "nenhum"}**\n` +
					`  ◦ ${visual.ownedFundos.length} ${visual.ownedFundos.length === 1 ? "comprado" : "comprados"}\n` +
					`• **Cor de fundo:** **${nomeCorFundo(visual.corFundo)}** • **Barra de XP:** **${nomeCorPerfil(visual.corBarra)}** • **Círculo:** **${nomeCorPerfil(visual.corCirculo)}**\n` +
					`• **Corvo no fundo:** **${visual.mostrarKurova ? "ligado" : "desligado"}** • **Bio:** ${visual.bio ? `“${visual.bio}”` : "nenhuma"}\n` +
					`• **Rações do pet:** **${racoesOf(account)}** • **Presets:** **${visual.presets.length}/${visual.limitePresets}**\n` +
					`• **Itens:**\n${itensLinhas.join("\n")}${aviso}`,
			),
			row(
				botaoIr(ownerId, "temas", "Temas", KV_EMOJIS.config),
				botaoIr(ownerId, "banners", "Banners", KV_EMOJIS.camera),
				botaoIr(ownerId, "decoracoes", "Decorações", KV_EMOJIS.estrela),
				botaoIr(ownerId, "personalizados", "Personalizados", KV_EMOJIS.diamante),
				botaoIr(ownerId, "presets", "Presets", KV_EMOJIS.presente),
			),
			row(
				...SHOP_ITEMS.map((item) =>
					button({
						id: customId(ECONOMY_SHOP_ID, "item-comprar", item.id, ownerId),
						label: `${item.name} (${formatOldCoins(item.price)})`,
						emoji: KV_EMOJIS.presente,
					}),
				),
			),
			row(botaoIr(ownerId, "racao", "Ração do pet", KV_EMOJIS.coracao), botaoAtualizar(ownerId, "inventario")),
		);
	} else {
		const linhas = PACOTES_RACAO.map((pacote) => {
			const rotulo = pacote.quantidade === 1 ? "1 ração" : `${pacote.quantidade} rações`;
			const detalhe =
				pacote.quantidade === 1
					? "Para alimentar seu pet uma vez."
					: `Sai por ${formatOldCoins(pacote.preco / pacote.quantidade)} moedas cada — economiza ${formatOldCoins(pacote.quantidade * PACOTES_RACAO[0].preco - pacote.preco)}.`;
			return `• **${rotulo}** — **${formatOldCoins(pacote.preco)} moedas**\n  ◦ ${detalhe}`;
		});
		parts.push(
			text(
				`${linhas.join("\n")}\n-# Seu estoque: ${racoesOf(account)} ${racoesOf(account) === 1 ? "ração" : "rações"} • Alimentar no /pet consome 1 ração.${aviso}`,
			),
			row(
				...PACOTES_RACAO.map((pacote) =>
					button({
						id: customId(ECONOMY_SHOP_ID, "racao-comprar", pacote.id, ownerId),
						label: `Comprar ${pacote.quantidade} (${formatOldCoins(pacote.preco)})`,
						emoji: KV_EMOJIS.coracao,
						style: ButtonStyle.Primary,
					}),
				),
				botaoAtualizar(ownerId, "racao"),
			),
		);
	}

	return containerMessage(container({ parts }));
}

export function tempoRestanteLoja(ms: number): string {
	if (ms <= 0) return "agora";
	const totalSegundos = Math.ceil(ms / 1000);
	const horas = Math.floor(totalSegundos / 3600);
	const minutos = Math.floor((totalSegundos % 3600) / 60);
	const segundos = totalSegundos % 60;
	if (horas > 0) return minutos > 0 ? `${horas}h ${minutos}min` : `${horas}h`;
	if (minutos > 0) return segundos > 0 ? `${minutos}min ${segundos}s` : `${minutos}min`;
	return `${segundos}s`;
}

function menuFundos(ownerId: string, visual: ShopVisual, selecionadoId?: string) {
	const selecionado = selecionadoId ?? visual.fundoAnimadoEquipado;
	return row(
		select({
			id: customId(ECONOMY_SHOP_ID, "fundo-menu", ownerId),
			placeholder: "Escolha um fundo animado para ver a prévia",
			options: FUNDOS_ANIMADOS.map((fundo) => {
				const equipado = visual.fundoAnimadoEquipado === fundo.id;
				const possui = visual.ownedFundos.includes(fundo.id);
				const situacao = equipado ? "Em uso" : possui ? "Possui" : "Não possui";
				return option({
					label: fundo.nome,
					value: fundo.id,
					description: `${formatOldCoins(fundo.preco)} moedas • ${situacao}`,
					emoji: emojiDeItem(fundo),
					selected: fundo.id === selecionado,
				});
			}),
		}),
	);
}

const CATEGORIA_INFO: Record<ShopCategory, { label: string; singular: string; emoji: string }> = {
	temas: { label: "Temas", singular: "tema", emoji: KV_EMOJIS.config },
	banners: { label: "Banners", singular: "banner", emoji: KV_EMOJIS.camera },
	decoracoes: { label: "Decorações", singular: "decoração", emoji: KV_EMOJIS.estrela },
};

export const FILTROS_VITRINE: Record<ShopFilter, string> = {
	todos: "Todos os itens",
	possuidos: "Possuídos",
	disponiveis: "Disponíveis",
};

export interface VitrineState {
	account: EconomyAccount;
	ownerId: string;
	categoria: ShopCategory;
	itemId: string | null;
	filtro: ShopFilter;
	aviso?: string | null;
	previewFileName?: string | null;
}

/** One item at a time with its preview, exactly the old vitrine. */
export function vitrineMessage(state: VitrineState): ContainerMessage {
	const { account, ownerId, categoria, filtro } = state;
	const visual = visualOf(account);
	const info = CATEGORIA_INFO[categoria];
	const lista = filtrarItens(visual, categoria, filtro);
	const aviso = state.aviso ? `\n${state.aviso}` : "";
	const parts: ContainerPart[] = [text(`# ${info.emoji} ${info.label} da Kurova`)];

	const selectFiltro = (itemId: string) =>
		row(
			select({
				id: customId(ECONOMY_SHOP_ID, "vitrine-filtro", categoria, itemId, ownerId),
				placeholder: "Filtrar itens",
				options: (Object.entries(FILTROS_VITRINE) as [ShopFilter, string][]).map(([valor, label]) =>
					option({ label, value: valor, selected: valor === filtro }),
				),
			}),
		);
	const botaoVoltar = button({
		id: customId(ECONOMY_SHOP_ID, "vitrine-menu", ownerId),
		label: "Voltar ao menu",
		emoji: KV_EMOJIS.presente,
	});

	if (lista.length === 0) {
		const primeiroId = state.itemId ?? "inicio";
		parts.push(
			text(
				`• Nenhum ${info.singular} neste filtro (${FILTROS_VITRINE[filtro].toLowerCase()}).\n◦ Troque o filtro abaixo para ver os outros itens.${aviso}`,
			),
			divider(),
			selectFiltro(primeiroId),
			row(
				select({
					id: customId(ECONOMY_SHOP_ID, "vitrine-ir", categoria, filtro, ownerId),
					placeholder: "Ir direto para um item",
					disabled: true,
					options: [option({ label: "Nenhum item neste filtro", value: "vazio" })],
				}),
			),
			row(botaoVoltar),
			text(`-# Item 0/0 • Sua carteira: **${formatOldCoins(account.wallet)} moedas**`),
		);
		return containerMessage(container({ parts }));
	}

	let indice = lista.findIndex((item) => item.id === state.itemId);
	if (indice < 0) indice = 0;
	const item = lista[indice]!;
	const estado = estadoItem(visual, categoria, item);
	const anterior = lista[(indice - 1 + lista.length) % lista.length]!;
	const proximo = lista[(indice + 1) % lista.length]!;

	if (state.previewFileName) {
		parts.push(gallery(`attachment://${state.previewFileName}`, `Prévia de ${item.nome} no /perfil e no /saldo`));
	}
	const situacao = estado.possui ? (item.preco > 0 ? "Comprado" : "Grátis") : "Não possui";
	parts.push(
		text(
			`## ${emojiDeItem(item)} ${item.nome}\n${item.descricao}\n• **Preço:** ${item.preco > 0 ? `**${formatOldCoins(item.preco)} moedas**` : "**Grátis**"}\n◦ **Situação:** ${situacao}` +
				(estado.emUso ? `\n◦ ${KV_EMOJIS.sucesso} **Em uso** nos seus cartões` : "") +
				aviso,
		),
		divider(),
	);
	const botaoAcao = estado.emUso
		? button({
				id: customId(ECONOMY_SHOP_ID, "vitrine-usar", categoria, filtro, item.id, ownerId),
				label: "Usando",
				emoji: KV_EMOJIS.sucesso,
				style: ButtonStyle.Success,
				disabled: true,
			})
		: estado.possui
			? button({
					id: customId(ECONOMY_SHOP_ID, "vitrine-usar", categoria, filtro, item.id, ownerId),
					label: "Usar",
					emoji: KV_EMOJIS.sucesso,
					style: ButtonStyle.Primary,
				})
			: button({
					id: customId(ECONOMY_SHOP_ID, "vitrine-comprar", categoria, filtro, item.id, ownerId),
					label: "Comprar",
					emoji: KV_EMOJIS.presente,
					style: ButtonStyle.Primary,
				});
	parts.push(
		row(
			button({
				id: customId(ECONOMY_SHOP_ID, "vitrine-nav", categoria, filtro, anterior.id, ownerId),
				label: "←",
			}),
			botaoAcao,
			button({
				id: customId(ECONOMY_SHOP_ID, "vitrine-previa", categoria, filtro, item.id, ownerId),
				label: "Prévia",
				emoji: KV_EMOJIS.camera,
			}),
			botaoVoltar,
			button({
				id: customId(ECONOMY_SHOP_ID, "vitrine-nav", categoria, filtro, proximo.id, ownerId),
				label: "→",
			}),
		),
		selectFiltro(item.id),
		row(
			select({
				id: customId(ECONOMY_SHOP_ID, "vitrine-ir", categoria, filtro, ownerId),
				placeholder: "Ir direto para um item",
				options: lista.slice(0, 25).map((opcao, i) => {
					const estadoOpcao = estadoItem(visual, categoria, opcao);
					const situacaoOpcao = estadoOpcao.emUso
						? "Em uso"
						: estadoOpcao.possui
							? "Comprado"
							: opcao.preco > 0
								? `${formatOldCoins(opcao.preco)} moedas`
								: "Grátis";
					return option({
						label: `${i + 1}. ${opcao.nome}`,
						value: opcao.id,
						description: situacaoOpcao,
						emoji: emojiDeItem(opcao),
						selected: opcao.id === item.id,
					});
				}),
			}),
		),
		text(`-# Item ${indice + 1}/${lista.length} • Sua carteira: **${formatOldCoins(account.wallet)} moedas**`),
	);
	return containerMessage(container({ parts }));
}

/** Animated-background preview: the real /perfil GIF with the candidate background. */
export function fundoPreviewMessage(state: {
	account: EconomyAccount;
	ownerId: string;
	fundoId: string;
	aviso?: string | null;
	previewFileName?: string | null;
}): ContainerMessage {
	const { account, ownerId } = state;
	const visual = visualOf(account);
	const fundo =
		getFundoAnimado(state.fundoId) ?? getFundoAnimado(visual.fundoAnimadoEquipado) ?? (FUNDOS_ANIMADOS[0]!);
	const indice = FUNDOS_ANIMADOS.findIndex((f) => f.id === fundo.id);
	const possui = visual.ownedFundos.includes(fundo.id);
	const equipado = visual.fundoAnimadoEquipado === fundo.id;
	const aviso = state.aviso ? `\n${state.aviso}` : "";
	const parts: ContainerPart[] = [text(`# ${KV_EMOJIS.diamante} Fundos animados`)];
	if (state.previewFileName) {
		parts.push(gallery(`attachment://${state.previewFileName}`, `Prévia animada de ${fundo.nome} no seu /perfil`));
	}
	parts.push(
		text(
			`## ${emojiDeItem(fundo)} ${fundo.nome}\n${fundo.descricao}\n• **Preço:** **${formatOldCoins(fundo.preco)} moedas**\n◦ **Situação:** ${possui ? "Comprado" : "Não possui"}` +
				(equipado ? `\n◦ ${KV_EMOJIS.sucesso} **Em uso** no seu /perfil` : "") +
				aviso,
		),
		divider(),
		menuFundos(ownerId, visual, fundo.id),
		row(
			equipado
				? button({
						id: customId(ECONOMY_SHOP_ID, "fundo-usar", fundo.id, ownerId),
						label: "Usando",
						emoji: KV_EMOJIS.sucesso,
						style: ButtonStyle.Success,
						disabled: true,
					})
				: possui
					? button({
							id: customId(ECONOMY_SHOP_ID, "fundo-usar", fundo.id, ownerId),
							label: "Usar",
							emoji: KV_EMOJIS.sucesso,
							style: ButtonStyle.Primary,
						})
					: button({
							id: customId(ECONOMY_SHOP_ID, "fundo-comprar", fundo.id, ownerId),
							label: "Comprar",
							emoji: KV_EMOJIS.presente,
							style: ButtonStyle.Primary,
						}),
			button({
				id: customId(ECONOMY_SHOP_ID, "fundo-desequipar", ownerId),
				label: "Desequipar",
				emoji: KV_EMOJIS.erro,
				disabled: !visual.fundoAnimadoEquipado,
			}),
			button({
				id: customId(ECONOMY_SHOP_ID, "ir", "pers-fundos", ownerId),
				label: "Voltar",
				emoji: KV_EMOJIS.diamante,
			}),
		),
		text(
			`-# Fundo ${indice + 1}/${FUNDOS_ANIMADOS.length} • Sua carteira: **${formatOldCoins(account.wallet)} moedas**`,
		),
	);
	return containerMessage(container({ parts }));
}

export type ConfirmTipo = "tema" | "banner" | "decoracao" | "fundo" | "racao" | "slot" | "item" | "banner-proprio";

export function confirmMessage(state: {
	account: EconomyAccount;
	ownerId: string;
	tipo: ConfirmTipo;
	id: string;
	titulo: string;
	descricao: string;
	preco: number;
	extra?: string;
	ts: number;
}): ContainerMessage {
	const { account, ownerId, tipo, id, preco, ts } = state;
	const parts: ContainerPart[] = [
		text(`# ${KV_EMOJIS.presente} ${tipo === "banner-proprio" ? "Confirmar banner" : "Confirmar compra"}`),
		text(
			`• **${state.titulo}**${state.descricao ? ` — ${state.descricao}` : ""}\n` +
				`• **Preço:** **${preco > 0 ? `${formatOldCoins(preco)} moedas` : "Grátis"}**\n` +
				`  ◦ Sua carteira: **${formatOldCoins(account.wallet)} moedas** → **${formatOldCoins(account.wallet - preco)} moedas**\n` +
				(state.extra ? `${state.extra}\n` : "") +
				"-# Expira em 5 minutos. O saldo é conferido de novo na hora de confirmar. Usar depois é grátis.",
		),
		row(
			button({
				id: customId(ECONOMY_SHOP_ID, "confirmar", tipo, id, ts, ownerId),
				label: tipo === "banner-proprio" ? "Confirmar banner" : "Confirmar compra",
				emoji: KV_EMOJIS.sucesso,
				style: ButtonStyle.Success,
			}),
			button({
				id: customId(ECONOMY_SHOP_ID, "cancelar", tipo, id, ownerId),
				label: "Cancelar",
				emoji: KV_EMOJIS.erro,
				style: ButtonStyle.Danger,
			}),
		),
	];
	return containerMessage(container({ parts }));
}

export function shopTextMessage(
	texto: string,
	ownerId: string,
	voltarSecao = "inicio",
	extra?: { label: string; action: string; args: string[] },
): ContainerMessage {
	const botoes = [
		button({
			id: customId(ECONOMY_SHOP_ID, "ir", voltarSecao, ownerId),
			label: "Voltar à loja",
			emoji: KV_EMOJIS.presente,
		}),
	];
	if (extra) {
		botoes.push(
			button({
				id: customId(ECONOMY_SHOP_ID, extra.action, ...extra.args, ownerId),
				label: extra.label,
				emoji: KV_EMOJIS.sucesso,
				style: ButtonStyle.Primary,
			}),
		);
	}
	return containerMessage(container({ parts: [text(texto), row(...botoes)] }));
}

export function shopHubAvisoMessage(texto: string, ownerId: string, secao: ShopSection): ContainerMessage {
	return containerMessage(
		container({ parts: [text(texto), menuLoja(ownerId, secao), row(botaoAtualizar(ownerId, secao))] }),
	);
}
