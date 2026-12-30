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
	honeypot: {
		key: "honeypot.defaultMessage",
		texts: [
			"Dieser Kanal ist eine Falle für Spam-Bots und gehackte Konten. **Wer hier postet, wird sofort vom Server entfernt**, und die letzten Nachrichten werden gelöscht.\n\nHier gibt es nichts zu sehen oder zu tun, also unterhalte dich bitte in einem anderen Kanal.",
			"This channel is a trap for spam bots and hacked accounts. **Anybody who posts here is removed from the server straight away**, and their recent messages are deleted.\n\nThere is nothing to see or do here, so please talk in another channel.",
			"Este canal es una trampa para bots de spam y cuentas hackeadas. **Quien publique aquí será expulsado del servidor de inmediato** y sus mensajes recientes se borrarán.\n\nNo hay nada que ver ni hacer aquí, así que habla en otro canal.",
			"Ce salon est un piège pour les bots de spam et les comptes piratés. **Toute personne qui y publie est retirée du serveur immédiatement** et ses messages récents sont supprimés.\n\nIl n’y a rien à voir ni à faire ici, alors discute dans un autre salon.",
			"Questo canale è una trappola per bot di spam e account compromessi. **Chi scrive qui viene rimosso subito dal server** e i suoi messaggi recenti vengono eliminati.\n\nQui non c’è nulla da vedere o fare, quindi parla in un altro canale.",
			"このチャンネルは、スパムボットや乗っ取られたアカウント向けの罠です。**ここに投稿した人はすぐにサーバーから削除され**、最近のメッセージも削除されます。\n\nここには見るものもすることもないので、別のチャンネルで話してください。",
			"Dit kanaal is een val voor spambots en gehackte accounts. **Wie hier post, wordt meteen van de server verwijderd** en recente berichten worden verwijderd.\n\nHier is niets te zien of te doen, dus praat in een ander kanaal.",
			"Este canal é uma armadilha para bots de spam e contas hackeadas. **Quem postar aqui é removido do servidor na hora**, e as mensagens recentes são apagadas.\n\nNão há nada para ver ou fazer aqui, então converse em outro canal.",
			"Этот канал — ловушка для спам-ботов и взломанных аккаунтов. **Тот, кто напишет здесь, будет сразу удалён с сервера**, а его недавние сообщения будут удалены.\n\nЗдесь нечего смотреть и делать, поэтому общайтесь в другом канале.",
		],
	},
	verify: {
		key: "settings.verifyDefaultMessage",
		texts: [
			"Drücke auf den Knopf unten, um dich zu verifizieren und den Rest des Servers freizuschalten.",
			"Press the button below to verify yourself and unlock the rest of the server.",
			"Pulsa el botón de abajo para verificarte y desbloquear el resto del servidor.",
			"Appuie sur le bouton ci-dessous pour te vérifier et débloquer le reste du serveur.",
			"Premi il pulsante qui sotto per verificarti e sbloccare il resto del server.",
			"下のボタンを押して認証し、サーバーの残りの部分を利用できるようにしてください。",
			"Druk op de knop hieronder om jezelf te verifiëren en de rest van de server te ontgrendelen.",
			"Aperte o botão abaixo para se verificar e liberar o resto do servidor.",
			"Нажмите кнопку ниже, чтобы пройти проверку и открыть остальную часть сервера.",
		],
	},
	tempVoice: {
		key: "tempVoice.defaultNameTemplate",
		texts: [
			"Kanal von {user}",
			"{user}’s channel",
			"Canal de {user}",
			"Salon de {user}",
			"Canale di {user}",
			"{user}のチャンネル",
			"Kanaal van {user}",
			"Canal de {user}",
			"Канал {user}",
			"{user}'s channel",
		],
	},
} as const;

export type DefaultMessageKind = keyof typeof STOCK;

/** Whether a saved text is still the stock one, in whichever language it was saved. */
export function isDefaultMessage(kind: DefaultMessageKind, message: string): boolean {
	return (STOCK[kind].texts as readonly string[]).includes(message.trim());
}

/** A saved stock text shown in the site's language; a server's own words are never rewritten. */
export function localisedDefault(kind: DefaultMessageKind, message: string, t: TFunction): string {
	return isDefaultMessage(kind, message) ? t(STOCK[kind].key) : message;
}
