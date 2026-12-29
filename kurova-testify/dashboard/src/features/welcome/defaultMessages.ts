import { type TFunction } from "i18next";

/** The stock texts in every language they have shipped in, so only an untouched default follows the site language. */
const STOCK = {
	welcome: {
		key: "welcome.defaultMessage",
		texts: [
			"Willkommen auf **{server}**, {user}! Du bist Mitglied **{count}**.",
			"Welcome to **{server}**, {user}! You are member **{count}**.",
			"¡Bienvenido a **{server}**, {user}! Eres el miembro **{count}**.",
			"Bienvenue sur **{server}**, {user} ! Tu es le membre **{count}**.",
			"Benvenuto su **{server}**, {user}! Sei il membro **{count}**.",
			"**{server}**へようこそ、{user}さん！あなたは**{count}**人目のメンバーです。",
			"Welkom op **{server}**, {user}! Je bent lid **{count}**.",
			"Boas-vindas a **{server}**, {user}! Você é o membro **{count}**.",
			"Добро пожаловать на **{server}**, {user}! Вы участник **{count}**.",
		],
	},
	goodbye: {
		key: "goodbye.defaultMessage",
		texts: [
			"**{username}** hat **{server}** verlassen. Jetzt sind wir **{count}**.",
			"**{username}** has left **{server}**. There are **{count}** of us now.",
			"**{username}** salió de **{server}**. Ahora somos **{count}**.",
			"**{username}** a quitté **{server}**. Nous sommes maintenant **{count}**.",
			"**{username}** ha lasciato **{server}**. Ora siamo **{count}**.",
			"**{username}**さんが**{server}**を退出しました。現在のメンバーは**{count}**人です。",
			"**{username}** heeft **{server}** verlaten. We zijn nu met **{count}**.",
			"**{username}** saiu de **{server}**. Agora somos **{count}**.",
			"**{username}** покинул **{server}**. Теперь нас **{count}**.",
		],
	},
	birthday: {
		key: "birthdays.defaultMessage",
		texts: [
			"Alles Gute zum Geburtstag, {user}! 🎂",
			"Happy birthday, {user}! 🎂",
			"¡Feliz cumpleaños, {user}! 🎂",
			"Joyeux anniversaire, {user} ! 🎂",
			"Buon compleanno, {user}! 🎂",
			"お誕生日おめでとう、{user}さん！🎂",
			"Gefeliciteerd met je verjaardag, {user}! 🎂",
			"Feliz aniversário, {user}! 🎂",
			"С днём рождения, {user}! 🎂",
			"Happy birthday, {user}!",
		],
	},
} as const;

export type DefaultMessageKind = keyof typeof STOCK;

/** A saved stock text shown in the site's language; a server's own words are never rewritten. */
export function localisedDefault(kind: DefaultMessageKind, message: string, t: TFunction): string {
	return (STOCK[kind].texts as readonly string[]).includes(message.trim()) ? t(STOCK[kind].key) : message;
}
