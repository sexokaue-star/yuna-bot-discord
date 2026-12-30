import { localiseSummary } from "@/features/changes/changes.utils";
import { i18next } from "@/i18n";

describe("localiseSummary", () => {
	it("words a Portuguese command summary in English", () => {
		expect(localiseSummary("Ativou quadro de estrelas", i18next.t)).toBe("Turned the starboard on");
		expect(
			localiseSummary(
				"Ativou proteção contra raid, alterou idade mínima da conta e entradas para um pico (proteção contra raid)",
				i18next.t,
			),
		).toBe("Turned raid protection on, changed minimum account age, joins for a spike (raid protection)");
		expect(localiseSummary("Alterou canal e mensagem (mensagens de boas-vindas)", i18next.t)).toBe(
			"Changed channel, message (welcomes)",
		);
	});

	it("words an English dashboard summary in Portuguese", async () => {
		await i18next.changeLanguage("pt");

		expect(localiseSummary("Turned levelling on", i18next.t)).toBe("Ativou níveis");
		expect(localiseSummary("Banned marcus", i18next.t)).toBe("Baniu marcus");
		expect(localiseSummary("Turned the honeypot on, Moved the trap channel", i18next.t)).toBe(
			"Ativou honeypot, Moveu o canal armadilha",
		);
		expect(localiseSummary("Gave kate access to 1 screen", i18next.t)).toBe("Deu a kate acesso a 1 tela");
		expect(localiseSummary("Gave kate access to 3 screens", i18next.t)).toBe("Deu a kate acesso a 3 telas");
	});

	it("keeps names and prizes inside a known pattern exactly as recorded", async () => {
		await i18next.changeLanguage("pt");

		expect(localiseSummary("Started a giveaway for Um jogo, edição especial", i18next.t)).toBe(
			"Iniciou um sorteio de Um jogo, edição especial",
		);
		expect(localiseSummary("Changed the lottery entryFee, frequency", i18next.t)).toBe(
			"Alterou preço do bilhete, agenda do sorteio (loteria)",
		);
	});

	it("leaves a summary it does not know as recorded, rather than guessing", () => {
		expect(localiseSummary("Frobnicated the widget", i18next.t)).toBe("Frobnicated the widget");
	});
});
