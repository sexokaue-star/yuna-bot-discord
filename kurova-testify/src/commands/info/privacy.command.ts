import { SECOND_MS } from "@config/constants";
import { defineCommand } from "@core/command";
import { type AnalyticsChoice, analyticsChoice, chooseAnalytics, eraseAnalytics, siteUrl } from "@lib/bot";
import { embed, reply, successEmbed, warningEmbed } from "@lib/discord";

const SENT: Record<AnalyticsChoice["sending"], string> = {
	off: "O bot não está enviando análise de uso para lugar nenhum agora. Se começar, vai respeitar a escolha abaixo.",
	identified:
		"Quando você usa um comando, botão, menu ou formulário, o bot envia qual foi, quando, em qual servidor e se funcionou para um serviço de análise mantido pelos donos dele. Seu ID de usuário do Discord, nome de usuário e foto vão junto, guardados criptografados por no máximo 90 dias, para os donos investigarem problemas e abusos.",
	hashed:
		"Quando você usa um comando, botão, menu ou formulário, o bot envia qual foi, quando, em qual servidor e se funcionou para um serviço de análise mantido pelos donos dele. No lugar do seu ID de usuário, ele envia um código que muda com frequência e não pode ser rastreado até você.",
};

export function privacyEmbed(choice: AnalyticsChoice, policyUrl: string | null) {
	const lines = [
		SENT[choice.sending],
		"Ele nunca envia suas mensagens nem nada do que você digita em um comando.",
		"",
		choice.optedOut
			? "**Você recusou**, então nada do que você faz é enviado. `/privacidade aceitar` liga de novo."
			: "Recuse quando quiser com `/privacidade recusar`. `/privacidade apagar` também apaga o que já foi enviado.",
		"",
		"Isso vale só para a análise de uso. O histórico do `/userinfo` guarda nomes, fotos, banner, boost, servidores onde a Kurova te viu, visualizações e última mensagem/call (hora e canal, sem conteúdo) por até 1 ano; no seu próprio histórico dá para parar de registrar e apagar. O resto fica por conta de `/apagar-meus-dados`.",
	];
	if (policyUrl !== null) lines.push("", `Aviso de privacidade: ${policyUrl}`);
	return embed({ category: "info", title: "Análise de uso", description: lines.join("\n") });
}

const ERASED = {
	erased:
		"Apaguei o que a análise de uso tinha sobre você, e você recusou daqui em diante. O que não dá mais para ligar a você expira sozinho.",
	failed:
		"Você recusou daqui em diante, mas não deu para alcançar o serviço de análise para apagar o que ele já tem. Use `/privacidade apagar` de novo depois.",
	off: "Você recusou. O bot não está enviando análise de uso para lugar nenhum agora, então não havia nada para apagar.",
} as const;

export default defineCommand({
	name: "privacy",
	description: "Shows what the bot's usage analytics record about you, and lets you opt out.",
	category: "info",
	private: true,
	cooldown: 5 * SECOND_MS,
	subcommands: [
		{
			name: "info",
			description: "Shows what the usage analytics record about you, and whether you're opted out.",
			async run(interaction, client) {
				const site = siteUrl(client.env);
				const policy = site === null ? null : `${site}/privacy`;
				await reply(interaction, {
					embeds: [privacyEmbed(await analyticsChoice(client, interaction.user.id), policy)],
				});
			},
		},
		{
			name: "opt-out",
			description: "Stops sending anything you do with the bot to its usage analytics.",
			async run(interaction, client) {
				await chooseAnalytics(client, interaction.user.id, true);
				await reply(interaction, {
					embeds: [
						successEmbed(
							"Pronto. Nada do que você faz com o bot é enviado para a análise de uso. `/privacidade aceitar` liga de novo.",
						),
					],
				});
			},
		},
		{
			name: "opt-in",
			description: "Counts your use of the bot in its usage analytics again.",
			async run(interaction, client) {
				await chooseAnalytics(client, interaction.user.id, false);
				await reply(interaction, {
					embeds: [successEmbed("Valeu. Seu uso do bot voltou a contar na análise de uso.")],
				});
			},
		},
		{
			name: "erase",
			description: "Deletes what the usage analytics hold about you, and opts you out.",
			async run(interaction, client) {
				await interaction.deferReply();
				const outcome = await eraseAnalytics(client, interaction.user.id);
				await reply(interaction, { embeds: [(outcome === "failed" ? warningEmbed : successEmbed)(ERASED[outcome])] });
			},
		},
	],
});
