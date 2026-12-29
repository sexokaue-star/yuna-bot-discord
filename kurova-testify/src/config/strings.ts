/** Not short at all means the money was spent between reading the balance and taking it. */
function shortBy(needed: number, purse: "wallet" | "bank"): string {
	return needed > 0
		? `Você precisa de mais **${needed.toLocaleString("pt-BR")}** na sua ${purse === "wallet" ? "carteira" : "conta do banco"}.`
		: `Sua ${purse === "wallet" ? "carteira" : "conta do banco"} mudou enquanto eu fazia isso. Confira \`/saldo\` e tente de novo.`;
}

export const strings = {
	generic: {
		guildOnly: "Este comando só pode ser usado dentro de um servidor.",
		profanity: "Sua mensagem tem palavrão, e isso não é permitido aqui.",
	},

	economy: {
		noAccount: "Você ainda não tem uma conta de economia. Crie uma com `/economia criar`.",
		targetNoAccount: (tag: string): string => `${tag} ainda não tem uma conta de economia.`,
		insufficientWallet: (needed: number): string => shortBy(needed, "wallet"),
		insufficientBank: (needed: number): string => shortBy(needed, "bank"),
		amountPositive: "O valor precisa ser um número inteiro acima de 0, como 500 ou 2.500.",
		selfTarget: "Você não pode usar este comando em você mesmo.",
		botTarget: "Bots não têm conta de economia.",
	},

	ticket: {
		created: "Seu ticket foi criado.",
		alreadyExists: "Você já tem um ticket aberto. Feche o atual antes de abrir outro.",
		alreadyClosing: "Este ticket já está sendo fechado.",
		cannotCreate: "Preciso da permissão Gerenciar canais para abrir um ticket. Peça a um administrador para me dar essa permissão.",
		staffRoleGone: "O cargo que cuida dos tickets foi apagado. Peça a um administrador para escolher outro com `/ticket configurar`.",
		noPermissions: "Você não tem permissão para fazer isso.",
		error: "Algo deu errado, tente de novo depois.",
		welcomeTitle: "Boas-vindas, e obrigado por abrir um ticket. Descreva seu problema com detalhes.",
		welcomeDescription:
			"Alguém da equipe de moderação vai cuidar do seu pedido em instantes.\nObrigado por esperar com paciência.",
		closeLabel: "Fechar",
		closeEmoji: "📪",
		lockLabel: "Trancar",
		lockEmoji: "🔒",
		unlockLabel: "Destrancar",
		unlockEmoji: "🔓",
		claimLabel: "Assumir",
		claimEmoji: "👋",
		manageLabel: "Membros",
		manageEmoji: "➕",
		manageMenuTitle: "Escolha um membro.",
		cannotAdd: "Escolha uma pessoa deste servidor que não abriu o ticket. Bots não podem ser adicionados.",
		closingTitle: "Este ticket está sendo fechado…",
		closingDescription: "O ticket será fechado em 5 segundos.",
		locked: "Ticket trancado com sucesso.",
		alreadyLocked: "Este ticket já está trancado.",
		unlocked: "Ticket destrancado com sucesso.",
		alreadyUnlocked: "Este ticket já está destrancado.",
		claimed: "Ticket assumido com sucesso por",
		alreadyClaimed: "Este ticket já foi assumido por",
		transcriptMember: "Membro:",
		transcriptClaimed: "Assumido:",
		transcriptModerator: "Moderador:",
		transcriptOnline: "Leia no painel",
		memberAdded: "foi adicionado ao ticket.",
		memberRemoved: "foi removido do ticket.",
	},

	moderation: {
		hierarchyUser: "Você não pode moderar alguém com cargo igual ou maior que o seu.",
		hierarchyBot: "Não consigo moderar alguém com cargo igual ou maior que o meu.",
		notModeratable: "Não consigo moderar esse membro.",
		selfTarget: "Você não pode usar este comando em você mesmo.",
		botTarget: "Você não pode usar este comando em mim.",
		memberNotFound: "Esse membro não está neste servidor.",
	},

	testPost: {
		note: (what: string, server: string): string =>
			`-# Um teste de ${what} do painel de **${server}**, enviado só para você. A próxima mensagem é o que os membros vão ver.`,
		what: {
			greeting: "a mensagem de boas-vindas",
			goodbye: "a mensagem de despedida",
			birthday: "a mensagem de aniversário",
			announcement: "um anúncio",
			plain: "uma mensagem",
		},
		dmClosed:
			"O Discord não entregou uma mensagem direta para você. Permita mensagens diretas de membros deste servidor nas suas configurações de privacidade e tente de novo.",
		notAMember: "Você não está neste servidor, então não há membro para preencher a mensagem.",
	},

	verification: {
		alreadyVerified: "Você já está verificado neste servidor.",
		wrongCode: "Esse código não está certo. Tente de novo.",
		success: "Você foi verificado.",
	},

	site: {
		/** The home page's description in a search result and a pasted link's card, kept under 160 characters. */
		preview: (bot: string): string =>
			`${bot} é um bot de Discord gratuito: moderação, níveis, música, tickets, sorteios e mais, com um painel web.`,
	},
} as const;
