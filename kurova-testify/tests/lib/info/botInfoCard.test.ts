import { botInfoCard } from "@lib/info/botInfoCard.util";

describe("bot info versão 2 (status primeiro)", () => {
	it("shows status, real numbers and both buttons, with no English or open-source wording", () => {
		const card = botInfoCard({
			name: "Kurova",
			avatarUrl: "https://cdn.discord/avatar.png",
			latencyMs: 87.4,
			onlineFor: "5 minutos",
			guilds: 2,
			members: 23,
			commands: 69,
			prefix: "k!",
			version: "1.0.0",
			developer: "Vitor",
			inviteUrl: "https://discord.com/oauth2/authorize?client_id=1",
			supportUrl: "https://discord.gg/Vvsh3cpQKz",
		});
		const json = JSON.stringify(card.components.map((component) => component.toJSON()));

		expect(json).toContain("-# Kurova  •  status");
		expect(json).toContain("Online e respondendo");
		expect(json).toContain("Seu servidor, do seu jeito");
		expect(json).toContain("**Latência** — 87 ms");
		expect(json).toContain("**Online há** — 5 minutos");
		expect(json).toContain("**Servidores** — 2  •  23 membros");
		expect(json).toContain("**Comandos** — 69  •  prefixo `k!`");
		expect(json).toContain("**Versão** — v1.0.0");
		expect(json).toContain("Adicionar ao servidor");
		expect(json).toContain("Servidor de suporte");
		expect(json).toContain("-# Kurova v1.0.0  •  desenvolvido por Vitor");
		expect(json).not.toContain("accent_color");
		expect(json).not.toMatch(/Servers|Members|Uptime|Latency|código aberto|TypeScript/);
	});

	it("still renders with no avatar and no links", () => {
		const card = botInfoCard({
			name: "Kurova",
			avatarUrl: undefined,
			latencyMs: -1,
			onlineFor: "0 segundos",
			guilds: 0,
			members: 0,
			commands: 0,
			prefix: "k!",
			version: "1.0.0",
			developer: "Vitor",
			inviteUrl: null,
			supportUrl: null,
		});
		expect(JSON.stringify(card.components.map((component) => component.toJSON()))).toContain("**Latência** — 0 ms");
	});
});
