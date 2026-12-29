import type { Message, PartialMessage } from "discord.js";
import { writeLog } from "../modules/shared.js";

const clip = (s: string | null | undefined) => (s ? s.slice(0, 500) : "(sem texto em cache)");

export async function onMessageDelete(message: Message | PartialMessage): Promise<void> {
  if (!message.guild || message.author?.bot) return;
  await writeLog(message.guild, "messageDelete", "Mensagem apagada", [
    `Autor: <@${message.author?.id ?? "?"}>`, `Canal: <#${message.channelId}>`, clip(message.content),
  ]);
}

export async function onMessageUpdate(oldMessage: Message | PartialMessage, newMessage: Message | PartialMessage): Promise<void> {
  if (!newMessage.guild || newMessage.author?.bot) return;
  if (oldMessage.content === newMessage.content) return;
  await writeLog(newMessage.guild, "messageEdit", "Mensagem editada", [
    `Autor: <@${newMessage.author?.id ?? "?"}>`, `Canal: <#${newMessage.channelId}>`,
    `Antes: ${clip(oldMessage.content)}`, `Depois: ${clip(newMessage.content)}`,
  ]);
}
