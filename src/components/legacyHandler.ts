import { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } from "discord.js";
import type { ComponentHandler } from "../structures/types.js";
import { UserError } from "../utils/errors.js";
import { MARRIAGE_COST } from "../services/legacyService.js";
import { adjustCoins, db, debitCoins, ensureUser, recordTx, spouseOf, transferCoins } from "../database/repositories/legacyRepository.js";
import { QUESTIONS } from "../commands/legacy/systems.js";
import { fmt, panel } from "../commands/legacy/ui.js";

export const legacyComponentHandler: ComponentHandler = {
  prefix: "legacy",
  async execute(interaction, parts) {
    if (!interaction.isButton()) return;
    const [, kind, ...rest] = parts;
    if (kind === "solicitar") {
      const [action, fromId, toId, amountRaw, expiresRaw] = rest;
      if (interaction.user.id !== toId) throw new UserError("Só quem recebeu o pedido pode responder.");
      if (Date.now() > Number(expiresRaw)) throw new UserError("Esse pedido expirou.");
      const amount = Number(amountRaw);
      if (action === "aceitar") {
        await transferCoins(toId!, fromId!, amount);
        await recordTx(interaction.guildId, toId!, fromId!, amount, "Solicitação aceita", "solicitar");
        await interaction.update({ components: [panel("Solicitação aceita", `<@${toId}> enviou **${fmt(amount)}** moedas para <@${fromId}>.`)], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
      } else {
        await interaction.update({ components: [panel("Solicitação recusada", `<@${toId}> recusou o pedido de **${fmt(amount)}** moedas.`)], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
      }
      return;
    }
    if (kind === "casar") {
      const [action, fromId, toId, expiresRaw] = rest;
      if (interaction.user.id !== toId) throw new UserError("Só quem recebeu o pedido pode responder.");
      if (Date.now() > Number(expiresRaw)) throw new UserError("Esse pedido expirou.");
      if (action === "recusar") {
        await interaction.update({ components: [panel("Pedido recusado", `<@${toId}> recusou o pedido de casamento.`)], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
        return;
      }
      if (await spouseOf(fromId!) || await spouseOf(toId!)) throw new UserError("Um dos dois já está casado(a).");
      await debitCoins(fromId!, MARRIAGE_COST);
      const [a, b] = [fromId!, toId!].sort();
      await db().marriage.create({ data: { userAId: a!, userBId: b! } });
      await recordTx(interaction.guildId, fromId!, interaction.client.user.id, MARRIAGE_COST, "Casamento", "casar");
      await interaction.update({ components: [panel("Casamento", `<@${fromId}> e <@${toId}> agora estão casados. Felicidades!`)], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
      return;
    }
    if (kind === "arena") {
      // legacy:arena:challenger:opponent:phase:idx:scoreA:scoreB:start:answer
      // phase 0 = desafiante responde 5; phase 1 = adversário responde as mesmas 5.
      const [challenger, opponent, phaseRaw, idxRaw, scoreARaw, scoreBRaw, startRaw, answerRaw] = rest;
      const phase = Number(phaseRaw); const idx = Number(idxRaw);
      const start = Number(startRaw); const answer = Number(answerRaw);
      const currentPlayer = phase === 0 ? challenger : opponent;
      if (interaction.user.id !== currentPlayer) throw new UserError("Não é a sua vez de responder.");
      const question = QUESTIONS[(start + idx) % QUESTIONS.length]!;
      const correct = answer === question.answer;
      let scoreA = Number(scoreARaw); let scoreB = Number(scoreBRaw);
      if (correct) { if (phase === 0) scoreA++; else scoreB++; }
      const nextIdx = idx + 1;
      if (nextIdx < 5) {
        const q = QUESTIONS[(start + nextIdx) % QUESTIONS.length]!;
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
          ...q.options.map((opt, optIdx) => new ButtonBuilder().setCustomId(`legacy:arena:${challenger}:${opponent}:${phase}:${nextIdx}:${scoreA}:${scoreB}:${start}:${optIdx}`).setLabel(opt).setStyle(ButtonStyle.Secondary)),
        );
        await interaction.update({ components: [panel("Arena — duelo", `${correct ? "Acertou!" : "Errou."} Pergunta ${nextIdx + 1}/5 para <@${currentPlayer}>:\n\n**${q.q}**`), row], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
        return;
      }
      if (phase === 0) {
        const q = QUESTIONS[start % QUESTIONS.length]!;
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
          ...q.options.map((opt, optIdx) => new ButtonBuilder().setCustomId(`legacy:arena:${challenger}:${opponent}:1:0:${scoreA}:${scoreB}:${start}:${optIdx}`).setLabel(opt).setStyle(ButtonStyle.Secondary)),
        );
        await interaction.update({ components: [panel("Arena — duelo", `<@${challenger}> fez **${scoreA}/5**. Agora é a vez de <@${opponent}>.\n\nPergunta 1/5:\n\n**${q.q}**`), row], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
        return;
      }
      await ensureUser(challenger!); await ensureUser(opponent!);
      const winner = scoreA === scoreB ? null : scoreA > scoreB ? challenger : opponent;
      const loser = winner === challenger ? opponent : challenger;
      if (winner && loser) {
        await db().user.update({ where: { id: winner }, data: { arenaWins: { increment: 1 }, arenaPoints: { increment: 10 + Math.max(scoreA, scoreB) } } });
        await db().user.update({ where: { id: loser }, data: { arenaLosses: { increment: 1 }, arenaPoints: { increment: Math.min(scoreA, scoreB) } } });
      }
      void adjustCoins;
      await interaction.update({ components: [panel("Arena — resultado", `<@${challenger}> **${scoreA}/5** x **${scoreB}/5** <@${opponent}>\n${winner ? `Vencedor: <@${winner}>` : "Empate!"}`)], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
    }
  },
};
