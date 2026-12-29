import { type AuditEvent } from "@testify/shared";

/** How the Discord panel names each audit event, so a select reads as English rather than gateway constants. */

export const AUDIT_EVENT_LABELS: Record<AuditEvent, { label: string; describes: string }> = {
	messageDelete: { label: "Mensagem apagada", describes: "A mensagem de alguém foi removida" },
	messageUpdate: { label: "Mensagem editada", describes: "Uma mensagem foi alterada" },
	channelCreate: { label: "Canal criado", describes: "Um novo canal apareceu" },
	channelDelete: { label: "Canal apagado", describes: "Um canal foi removido" },
	channelUpdate: { label: "Canal atualizado", describes: "Um canal foi renomeado ou reconfigurado" },
	roleCreate: { label: "Cargo criado", describes: "Um novo cargo foi adicionado" },
	roleDelete: { label: "Cargo apagado", describes: "Um cargo foi removido" },
	roleUpdate: { label: "Cargo atualizado", describes: "O nome, a cor ou as permissões de um cargo mudaram" },
	memberJoin: { label: "Membro entrou", describes: "Alguém entrou no servidor" },
	memberLeave: { label: "Membro saiu", describes: "Alguém saiu ou foi removido" },
	memberUpdate: { label: "Membro atualizado", describes: "Apelido, cargos, silenciamento ou boost alterado" },
	banAdd: { label: "Membro banido", describes: "Alguém foi banido" },
	banRemove: { label: "Membro desbanido", describes: "Um banimento foi removido" },
	honeypotCatch: { label: "Captura do honeypot", describes: "Alguém foi removido por postar na armadilha" },
	emojiUpdate: { label: "Emoji alterado", describes: "Emojis do servidor foram adicionados ou removidos" },
	guildUpdate: { label: "Servidor atualizado", describes: "Configurações do servidor alteradas" },
	inviteUpdate: { label: "Convites alterados", describes: "Um convite foi criado ou apagado" },
	threadUpdate: { label: "Tópicos alterados", describes: "Um tópico foi criado, arquivado ou apagado" },
	voiceUpdate: { label: "Atividade de voz", describes: "Membros entrando ou saindo de canais de voz" },
};
