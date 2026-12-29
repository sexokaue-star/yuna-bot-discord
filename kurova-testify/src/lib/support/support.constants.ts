import { type SupportTopic } from "@testify/shared";

export const SUPPORT_PANEL_ID = "support";

/** Each topic's name in Discord and on the guides page the server writes, which are English as the articles are. */
export const SUPPORT_TOPIC_LABELS: Record<SupportTopic, string> = {
	"getting-started": "Primeiros passos",
	dashboard: "Usando o painel",
	setup: "Configurando recursos",
	moderation: "Moderação",
	community: "Economia, jogos e diversão",
	music: "Música",
	troubleshooting: "Resolvendo problemas",
	commands: "Referência de comandos",
};
