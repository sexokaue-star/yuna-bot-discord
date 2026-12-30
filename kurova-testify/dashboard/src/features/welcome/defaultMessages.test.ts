import { type TFunction } from "i18next";
import { isDefaultMessage, localisedDefault } from "@/features/welcome/defaultMessages";

const t = ((key: string) => `shown:${key}`) as TFunction;

describe("localisedDefault", () => {
	it.each([
		[
			"honeypot",
			"Este canal é uma armadilha para bots de spam e contas hackeadas. **Quem postar aqui é removido do servidor na hora**, e as mensagens recentes são apagadas.\n\nNão há nada para ver ou fazer aqui, então converse em outro canal.",
		],
		["verify", "Aperte o botão abaixo para se verificar e liberar o resto do servidor."],
		["tempVoice", "{user}'s channel"],
	] as const)("shows a saved stock %s text in the site's language", (kind, saved) => {
		expect(isDefaultMessage(kind, saved)).toBe(true);
		expect(localisedDefault(kind, saved, t)).toMatch(/^shown:/);
	});

	it.each([
		["honeypot", "Keep out."],
		["verify", "Aperte o botão abaixo para se verificar."],
		["tempVoice", "🎮 {user}"],
	] as const)("never rewrites a server's own %s words", (kind, saved) => {
		expect(isDefaultMessage(kind, saved)).toBe(false);
		expect(localisedDefault(kind, saved, t)).toBe(saved);
	});
});
