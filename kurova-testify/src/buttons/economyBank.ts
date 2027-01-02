import { MessageFlags } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { type ComponentInteraction, defineButton } from "@core/button";
import {
	buyInvestShares,
	credit,
	debitWallet,
	getAccount,
	sellInvestShares,
} from "@database/repositories/economyRepository";
import { container, containerMessage, formValue, modalForm, redrawPanel, text } from "@lib/discord";
import {
	buildExtratoDetalhesMessage,
	buildExtratoMessage,
	buildInvestirMessage,
	claimSolicitacao,
	ECONOMY_BANK_ID,
	extratoTxCode,
	fmt,
	fmtCotas,
	fmtMoedas,
	INVEST_COMPRA_MINIMA,
	investPosicao,
	investPrecoEm,
	parseExtratoPeriodo,
	parseExtratoTipo,
	parseInvestValor,
	releaseSolicitacao,
	solicitacaoExpirada,
} from "@lib/economy";

function avatarUrl(interaction: ComponentInteraction): string | null {
	return interaction.client.user.displayAvatarURL({ size: 128 });
}

function textoMessage(texto: string) {
	return containerMessage(container({ parts: [text(texto)] }));
}

async function erroSemFechar(interaction: ComponentInteraction, mensagem: string): Promise<void> {
	if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate().catch(() => null);
	await interaction
		.followUp({ content: `${KV_EMOJIS.erro} ${mensagem}`, flags: MessageFlags.Ephemeral })
		.catch(() => null);
}

async function painelInvestir(interaction: ComponentInteraction) {
	const account = await getAccount(interaction.user.id);
	return buildInvestirMessage(account, { ownerId: interaction.user.id, avatarUrl: avatarUrl(interaction) });
}

async function sucessoInvestir(interaction: ComponentInteraction, mensagem: string): Promise<void> {
	const payload = await painelInvestir(interaction);
	if (!interaction.deferred && !interaction.replied) {
		await redrawPanel(interaction, payload).catch(async () => {
			await interaction
				.followUp({
					content: `${KV_EMOJIS.erro} Não consegui atualizar o /investir. Abra o /investir novamente.`,
					flags: MessageFlags.Ephemeral,
				})
				.catch(() => null);
		});
	} else {
		await interaction.editReply(payload).catch(() => null);
	}
	await interaction
		.followUp({ content: `${KV_EMOJIS.sucesso} ${mensagem}`, flags: MessageFlags.Ephemeral })
		.catch(() => null);
}

async function executarCompra(interaction: ComponentInteraction, valor: number): Promise<void> {
	if (!Number.isInteger(valor) || valor <= 0) {
		await erroSemFechar(interaction, "Valor inválido. Use um número inteiro de moedas.");
		return;
	}
	if (valor < INVEST_COMPRA_MINIMA) {
		await erroSemFechar(interaction, `A compra mínima é de **${fmtMoedas(INVEST_COMPRA_MINIMA)} moedas**.`);
		return;
	}
	const preco = investPrecoEm();
	const account = await buyInvestShares(interaction.user.id, valor, preco);
	if (account === null) {
		const atual = await getAccount(interaction.user.id);
		await erroSemFechar(interaction, `Saldo insuficiente: você tem **${fmtMoedas(atual.wallet)} moedas** na carteira.`);
		return;
	}
	const cotas = Math.round((valor / preco) * 10000) / 10000;
	await sucessoInvestir(
		interaction,
		`Você comprou **${fmtCotas(cotas)} cotas** por **${fmtMoedas(valor)} moedas**. Carteira: **${fmtMoedas(account.wallet)} moedas**.`,
	);
}

async function executarVenda(interaction: ComponentInteraction, valor: number | "tudo"): Promise<void> {
	const antes = await getAccount(interaction.user.id);
	const pos = investPosicao(antes);
	if (pos.cotas <= 0) {
		await erroSemFechar(interaction, "Você ainda não tem cotas para vender.");
		return;
	}
	let credito: number;
	let cotasVendidas: number;
	if (valor === "tudo") {
		credito = Math.max(1, Math.floor(pos.valorAtual));
		cotasVendidas = pos.cotas;
	} else {
		if (!Number.isInteger(valor) || valor <= 0) {
			await erroSemFechar(interaction, "Valor inválido. Use um número inteiro de moedas.");
			return;
		}
		if (valor > pos.valorAtual) {
			await erroSemFechar(
				interaction,
				`Sua posição vale **${fmtMoedas(pos.valorAtual)} moedas** agora. Venda um valor menor ou use **Vender tudo**.`,
			);
			return;
		}
		credito = valor;
		cotasVendidas = Math.min(pos.cotas, Math.round((valor / pos.precoAtual) * 10000) / 10000);
	}
	const account = await sellInvestShares(interaction.user.id, cotasVendidas, credito);
	if (account === null) {
		const atual = investPosicao(await getAccount(interaction.user.id));
		await erroSemFechar(
			interaction,
			`Sua posição vale **${fmtMoedas(atual.valorAtual)} moedas** agora. Venda um valor menor ou use **Vender tudo**.`,
		);
		return;
	}
	await sucessoInvestir(
		interaction,
		`Você vendeu **${fmtCotas(cotasVendidas)} cotas** por **${fmtMoedas(credito)} moedas**. Carteira: **${fmtMoedas(account.wallet)} moedas**.`,
	);
}

async function responderSolicitacao(
	interaction: ComponentInteraction,
	aceitar: boolean,
	args: string[],
): Promise<void> {
	const [nonce = "", solicitanteId = "", valorRaw = "0", criadaEmRaw = "0"] = args;
	const valor = Number.parseInt(valorRaw, 10);
	const criadaEmSeg = Number.parseInt(criadaEmRaw, 10);
	if (!claimSolicitacao(nonce)) {
		await interaction
			.reply({
				content: `${KV_EMOJIS.erro} Essa solicitação já foi respondida.`,
				flags: MessageFlags.Ephemeral,
			})
			.catch(() => null);
		return;
	}
	await interaction.deferUpdate().catch(() => null);
	if (solicitacaoExpirada(criadaEmSeg)) {
		await interaction.editReply(textoMessage(`${KV_EMOJIS.erro} Essa solicitação expirou.`)).catch(() => null);
		return;
	}
	if (!aceitar) {
		await interaction.editReply(textoMessage("Solicitação recusada.")).catch(() => null);
		const solicitante = await interaction.client.users.fetch(solicitanteId).catch(() => null);
		await solicitante
			?.send(
				`${KV_EMOJIS.grafico} **Transferência:** <@${interaction.user.id}> recusou sua solicitação de **${fmt(valor)} moedas**.`,
			)
			.catch(() => null);
		return;
	}
	const debited = await debitWallet(interaction.user.id, valor, "/solicitar");
	if (debited === null) {
		releaseSolicitacao(nonce);
		const atual = await getAccount(interaction.user.id);
		await interaction
			.followUp({
				content: `${KV_EMOJIS.erro} Saldo insuficiente no momento — você tem **${fmt(atual.wallet)} moedas**. A solicitação continua pendente, tente de novo depois.`,
				flags: MessageFlags.Ephemeral,
			})
			.catch(() => null);
		return;
	}
	const credited = await credit(solicitanteId, valor, "/solicitar");
	await interaction
		.editReply(textoMessage(`${KV_EMOJIS.sucesso} Solicitação aceita — transferência concluída!`))
		.catch(() => null);
	const solicitante = await interaction.client.users.fetch(solicitanteId).catch(() => null);
	await solicitante
		?.send(
			`${KV_EMOJIS.grafico} **Transferência:** <@${interaction.user.id}> te enviou **${fmt(valor)} moedas**! Seu saldo agora é **${fmt(credited.wallet)} moedas**.`,
		)
		.catch(() => null);
}

export default defineButton({
	id: ECONOMY_BANK_ID,
	ownerOnly: true,

	async run(interaction, context) {
		const args = context.args;
		const ownerId = interaction.user.id;

		switch (context.action) {
			case "extrato-pag":
			case "extrato-tipo":
			case "extrato-periodo":
			case "extrato-voltar": {
				const pagina =
					context.action === "extrato-pag"
						? Number.parseInt(args[0] ?? "1", 10)
						: context.action === "extrato-voltar"
							? Number.parseInt(args[2] ?? "1", 10)
							: 1;
				const tipo = parseExtratoTipo(context.action === "extrato-pag" ? args[1] : args[0]);
				const periodo = parseExtratoPeriodo(context.action === "extrato-pag" ? args[2] : args[1]);
				const account = await getAccount(ownerId);
				await redrawPanel(
					interaction,
					buildExtratoMessage(account, {
						tipo,
						periodo,
						pagina: Number.isNaN(pagina) ? 1 : pagina,
						ownerId,
						avatarUrl: avatarUrl(interaction),
					}),
				);
				return;
			}
			case "extrato-detalhe":
			case "extrato-copiar": {
				const detalhe = context.action === "extrato-detalhe";
				const atMs = Number.parseInt((detalhe ? args[3] : args[0]) ?? "0", 10);
				const amount = Number.parseInt((detalhe ? args[4] : args[1]) ?? "0", 10);
				const account = await getAccount(ownerId);
				const tx = account.transactions.find((t) => new Date(t.at).getTime() === atMs && t.amount === amount);
				if (tx === undefined) {
					await interaction.reply({
						content: `${KV_EMOJIS.erro} Não foi possível encontrar essa transação no seu extrato.`,
						flags: MessageFlags.Ephemeral,
					});
					return;
				}
				if (!detalhe) {
					await interaction.reply({ content: `\`${extratoTxCode(tx)}\``, flags: MessageFlags.Ephemeral });
					return;
				}
				await redrawPanel(
					interaction,
					buildExtratoDetalhesMessage(tx, {
						tipo: parseExtratoTipo(args[0]),
						periodo: parseExtratoPeriodo(args[1]),
						pagina: Number.parseInt(args[2] ?? "1", 10) || 1,
						ownerId,
						avatarUrl: avatarUrl(interaction),
					}),
				);
				return;
			}
			case "solicitar-aceitar":
				await responderSolicitacao(interaction, true, args);
				return;
			case "solicitar-recusar":
				await responderSolicitacao(interaction, false, args);
				return;
			case "investir-atualizar":
				await redrawPanel(interaction, await painelInvestir(interaction));
				return;
			case "investir-comprar":
				await executarCompra(interaction, Number.parseInt(args[0] ?? "0", 10));
				return;
			case "investir-vender":
				await executarVenda(interaction, Number.parseInt(args[0] ?? "0", 10));
				return;
			case "investir-vender-tudo":
				await executarVenda(interaction, "tudo");
				return;
			case "investir-comprar-valor":
			case "investir-vender-valor": {
				if (!interaction.isMessageComponent()) return;
				const comprar = context.action === "investir-comprar-valor";
				await interaction.showModal(
					modalForm({
						id: ECONOMY_BANK_ID,
						action: comprar ? "investir-comprar-modal" : "investir-vender-modal",
						args: [ownerId],
						title: comprar ? "Comprar cotas da Kurova" : "Vender cotas da Kurova",
						fields: [
							{
								id: "valor",
								label: comprar
									? `Valor em moedas (mín. ${fmtMoedas(INVEST_COMPRA_MINIMA)})`
									: "Valor em moedas para vender",
								placeholder: "Ex.: 250.000",
								maxLength: 15,
							},
						],
					}),
				);
				return;
			}
			case "investir-comprar-modal":
			case "investir-vender-modal": {
				const valor = parseInvestValor(formValue(interaction, "valor"));
				if (!Number.isFinite(valor)) {
					await erroSemFechar(interaction, "Valor inválido. Use um número inteiro de moedas, ex.: 250.000.");
					return;
				}
				if (context.action === "investir-comprar-modal") await executarCompra(interaction, valor);
				else await executarVenda(interaction, valor);
				return;
			}
			default:
				return;
		}
	},
});
