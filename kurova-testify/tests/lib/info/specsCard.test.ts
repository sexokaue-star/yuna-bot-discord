import { specsCard } from "@lib/info/specsCard.util";

describe("bot especificacoes versão 1 (grade técnica)", () => {
	it("shows the technical grid, detail lines and both buttons, with no running text", () => {
		const card = specsCard({
			name: "Kurova",
			avatarUrl: "https://cdn.discord/avatar.png",
			platform: "Linux x64",
			cores: 8,
			latencyMs: 87.4,
			botMemory: "191 MB",
			serverMemory: "17,0 / 30,6 GB",
			nodeMajor: "24",
			cpuModel: "AMD EPYC 7R13",
			discordJsVersion: "14.28.1",
			heapUsed: "79 MB",
			version: "1.0.0",
			statusUrl: "https://usekurova.onrender.com/status",
			supportUrl: "https://discord.gg/Vvsh3cpQKz",
		});
		const json = JSON.stringify(card.components.map((component) => component.toJSON()));

		expect(json).toContain("-# Kurova  •  hardware e ambiente");
		expect(json).toContain("## Especificações");
		expect(json).toContain("**Linux x64** plataforma");
		expect(json).toContain("**8 núcleos** processador");
		expect(json).toContain("**87 ms** latência");
		expect(json).toContain("**191 MB** memória do bot");
		expect(json).toContain("**17,0 / 30,6 GB** memória do servidor");
		expect(json).toContain("**Node 24** ambiente");
		expect(json).toContain("**Processador** — AMD EPYC 7R13");
		expect(json).toContain("**discord.js** — v14.28.1");
		expect(json).toContain("**Heap usado** — 79 MB");
		expect(json).toContain("Ver status");
		expect(json).toContain("Servidor de suporte");
		expect(json).toContain("-# Kurova v1.0.0  •  atualizado agora");
		expect(json).not.toContain("accent_color");
		expect(json).not.toMatch(/Hardware e ambiente de execução|Plataforma:|Memória do sistema:/);
	});

	it("still renders with no avatar and no links", () => {
		const card = specsCard({
			name: "Kurova",
			avatarUrl: undefined,
			platform: "Linux x64",
			cores: 1,
			latencyMs: -1,
			botMemory: "10 MB",
			serverMemory: "1,0 / 2,0 GB",
			nodeMajor: "24",
			cpuModel: "Desconhecido",
			discordJsVersion: "14.28.1",
			heapUsed: "5 MB",
			version: "1.0.0",
			statusUrl: null,
			supportUrl: null,
		});
		expect(JSON.stringify(card.components.map((component) => component.toJSON()))).toContain("**0 ms** latência");
	});
});
