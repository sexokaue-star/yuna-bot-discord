import { SlashCommandBuilder } from "discord.js";
import { economyService } from "../../modules/shared.js";
import { ECONOMY } from "../../services/economyService.js";
import type { Command } from "../../structures/types.js";
import { UserError } from "../../utils/errors.js";

const fmt = (n: number) => n.toLocaleString("pt-BR");

const saldo: Command = {
  module: "economy",
  data: new SlashCommandBuilder().setName("saldo").setDescription("Mostra carteira e banco.")
    .addUserOption((o) => o.setName("usuario").setDescription("Quem consultar. Padrão: você.")),
  async execute(interaction) {
    const user = interaction.options.getUser("usuario") ?? interaction.user;
    if (user.bot) throw new UserError("Bots não têm saldo.");
    const wallet = await economyService().wallet(user.id);
    await interaction.reply({
      content: `**${user.username}**\nCarteira: **${fmt(wallet.coins)}** moedas\nBanco: **${fmt(wallet.bank)}** moedas`,
      allowedMentions: { parse: [] },
    });
  },
};

function claimCommand(
  name: string, description: string,
  run: (interaction: Parameters<Command["execute"]>[0]) => Promise<{ amount: number; coins: number }>,
  label: string,
): Command {
  return {
    module: "economy",
    data: new SlashCommandBuilder().setName(name).setDescription(description),
    async execute(interaction) {
      const { amount, coins } = await run(interaction);
      await interaction.reply(`Você recebeu **${fmt(amount)}** moedas ${label}. Carteira: **${fmt(coins)}**.`);
    },
  };
}

const diario = claimCommand("diario", "Resgata a recompensa diária.", async (interaction) => {
  const service = economyService();
  const amount = await service.dailyAmount(interaction.inGuild() ? interaction.guildId : null);
  const r = await service.claim("daily", interaction.user.id, amount);
  return { amount: r.amount, coins: r.wallet.coins };
}, "do dia");

const semanal = claimCommand("semanal", `Resgata ${ECONOMY.weeklyAmount} moedas da semana.`, async (interaction) => {
  const r = await economyService().claim("weekly", interaction.user.id, ECONOMY.weeklyAmount);
  return { amount: r.amount, coins: r.wallet.coins };
}, "da semana");

const mensal = claimCommand("mensal", `Resgata ${fmt(ECONOMY.monthlyAmount)} moedas do mês.`, async (interaction) => {
  const r = await economyService().claim("monthly", interaction.user.id, ECONOMY.monthlyAmount);
  return { amount: r.amount, coins: r.wallet.coins };
}, "do mês");

const trabalhar = claimCommand(
  "trabalhar", `Trabalha e ganha de ${ECONOMY.workMin} a ${ECONOMY.workMax} moedas.`,
  async (interaction) => {
    const r = await economyService().work(interaction.user.id);
    return { amount: r.amount, coins: r.wallet.coins };
  }, "trabalhando",
);

const depositar: Command = {
  module: "economy",
  data: new SlashCommandBuilder().setName("depositar").setDescription("Deposita moedas no banco.")
    .addIntegerOption((o) => o.setName("valor").setDescription("Quanto depositar. 0 = tudo.").setRequired(true).setMinValue(0)),
  async execute(interaction) {
    const { wallet, amount } = await economyService()
      .deposit(interaction.user.id, interaction.options.getInteger("valor", true));
    await interaction.reply(
      `Depositou **${fmt(amount)}** moedas. Carteira: **${fmt(wallet.coins)}** · Banco: **${fmt(wallet.bank)}**.`,
    );
  },
};

const sacar: Command = {
  module: "economy",
  data: new SlashCommandBuilder().setName("sacar").setDescription("Saca moedas do banco.")
    .addIntegerOption((o) => o.setName("valor").setDescription("Quanto sacar. 0 = tudo.").setRequired(true).setMinValue(0)),
  async execute(interaction) {
    const { wallet, amount } = await economyService()
      .withdraw(interaction.user.id, interaction.options.getInteger("valor", true));
    await interaction.reply(
      `Sacou **${fmt(amount)}** moedas. Carteira: **${fmt(wallet.coins)}** · Banco: **${fmt(wallet.bank)}**.`,
    );
  },
};

const pagar: Command = {
  module: "economy",
  data: new SlashCommandBuilder().setName("pagar").setDescription("Paga moedas para outro usuário.")
    .addUserOption((o) => o.setName("usuario").setDescription("Quem recebe.").setRequired(true))
    .addIntegerOption((o) => o.setName("valor").setDescription("Quanto pagar.").setRequired(true).setMinValue(1)),
  async execute(interaction) {
    const target = interaction.options.getUser("usuario", true);
    if (target.bot) throw new UserError("Não dá para pagar um bot.");
    const amount = interaction.options.getInteger("valor", true);
    const { from } = await economyService().transfer(interaction.user.id, target.id, amount);
    await interaction.reply({
      content: `Você pagou **${fmt(amount)}** moedas para <@${target.id}>. Carteira: **${fmt(from.coins)}**.`,
      allowedMentions: { parse: [] },
    });
  },
};

export const economyCommands: Command[] = [
  saldo, diario, semanal, mensal, trabalhar, depositar, sacar, pagar,
];
