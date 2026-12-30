import { uptimeCard } from "@lib/info/uptimeCard.util";

const MINUTE = 60_000;

describe("tempo online versão 2 (status primeiro)", () => {
	it("shows status first, the four rows and the connect time, with no accent", () => {
		const card = uptimeCard({
			name: "Kurova",
			avatarUrl: "https://cdn.discord/avatar.png",
			processMs: 39 * MINUTE + 6000,
			gatewayMs: 38 * MINUTE + 41_000,
			latencyMs: 87.4,
			version: "1.0.0",
			statusUrl: "https://usekurova.onrender.com/status",
			supportUrl: "https://discord.gg/Vvsh3cpQKz",
		});
		const json = JSON.stringify(card.components.map((component) => component.toJSON()));

		expect(json).toContain("-# Kurova  •  status");
		expect(json).toContain("## Tempo online");
		expect(json).toContain("**Online há 39 minutos, 6 segundos**");
		expect(json).toContain("Respondendo normalmente desde que ligou.");
		expect(json).toContain("**Processo** — 39 min 6 s");
		expect(json).toContain("**Gateway** — 38 min 41 s");
		expect(json).toContain("**Iniciado** — há 39 minutos, 6 segundos");
		expect(json).toContain("**Latência** — 87 ms");
		expect(json).toContain("Levou 25 segundos pra conectar no Discord.");
		expect(json).toContain("Ver status");
		expect(json).toContain("Suporte");
		expect(json).toContain("-# Kurova v1.0.0  •  atualizado agora");
		expect(json).not.toContain("accent_color");
	});

	it("still renders with no avatar, no links and gateway not connected", () => {
		const card = uptimeCard({
			name: "Kurova",
			avatarUrl: undefined,
			processMs: 5000,
			gatewayMs: null,
			latencyMs: -1,
			version: "1.0.0",
			statusUrl: null,
			supportUrl: null,
		});
		const json = JSON.stringify(card.components.map((component) => component.toJSON()));

		expect(json).toContain("**Gateway** — não conectado");
		expect(json).toContain("Ainda conectando no Discord.");
		expect(json).toContain("**Latência** — 0 ms");
	});
});
