// Evento: slash commands, botões, modais e menus.
const {
  AttachmentBuilder,
  Events,
  MessageFlags,
} = require('discord.js');
const { rejeitarSeOutro, rejeitarSemGuild, paginaDe, containerTextoV2, responderErroInteracao } = require('../utils/interacao');
const { CATEGORIAS, COMANDOS_ESPERADOS, VISTA_PRIMEIROS_PASSOS, payloadAjuda } = require('../utils/ajudaComponents');
const { montarLeaderboardImagem, botoesLeaderboard } = require('../utils/leaderboardCard');
const { containerAvatar, embedCarregando, montarEmbedUserinfo } = require('../utils/userinfoComponents');
const { getPerfil } = require('../database/userinfo');
const { xpLigadoNoServidor, AVISO_XP_DESLIGADO } = require('../database/config');
const { emojiText } = require('../utils/emojis');
const { getVisualUsuario } = require('../systems/loja/store');


// Navegação do /ajuda com reserva: o hub leva o banner anexado
// (upload na edição); se o update falhar, confirma a interação e
// edita com o mesmo painel sem a media gallery, para a navegação
// nunca travar em "não dá pra abrir".
async function atualizarAjuda(interaction, vista) {
  try {
    await interaction.update(
      payloadAjuda(interaction.client, vista, interaction.user, interaction.guildId),
    );
  } catch (err) {
    console.error('[ajuda] Falha ao navegar, tentando sem banner:', err.message);
    await interaction.deferUpdate().catch(() => {});
    await interaction.editReply(
      payloadAjuda(interaction.client, vista, interaction.user, interaction.guildId, { banner: false }),
    );
  }
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      // ---- Autocomplete: /ajuda comando:<nome> ----
      if (typeof interaction.isAutocomplete === 'function' && interaction.isAutocomplete()) {
        if (interaction.commandName === 'ajuda') {
          const focado = interaction.options.getFocused(true);
          if (focado.name === 'comando') {
            const busca = String(focado.value ?? '').trim().toLowerCase().replace(/^\//, '');
            const opcoes = COMANDOS_ESPERADOS
              .filter((nome) => nome.includes(busca))
              .slice(0, 25)
              .map((nome) => ({ name: `/${nome}`, value: nome }));
            await interaction.respond(opcoes).catch(() => {});
          }
        }
        return;
      }

      // ---- Slash commands ----
      if (interaction.isChatInputCommand()) {
        const command = interaction.client.commands.get(interaction.commandName);
        if (!command) return;
        // Modo manutenção (painel do dono): comandos dos outros
        // usuários respondem aviso curto; o dono usa tudo, incluindo
        // o /dono para desligar a manutenção.
        const { manutencaoLigada } = require('../systems/dono/store');
        if (manutencaoLigada() && interaction.commandName !== 'dono') {
          const { ehDono, garantirDono } = require('../systems/dono/owner');
          await garantirDono(interaction.client);
          if (!ehDono(interaction.user.id)) {
            await interaction.reply({
              content: `${emojiText('engrenagem')} A Kurova está em manutenção agora. Tente de novo daqui a pouco.`,
              flags: MessageFlags.Ephemeral,
            });
            return;
          }
        }
        // Bloqueio de comandos (/cblock): fora dos canais/categorias
        // permitidos, responde efêmero e não executa (nem consome
        // cooldown). /cblock e /config sempre passam; DM nunca
        // bloqueia; admin, cargos/membros que ignoram e o dono da
        // Kurova usam em qualquer lugar.
        const { comandoBloqueado } = require('../systems/cblock/regra');
        if (comandoBloqueado(interaction)) {
          const { ehDono, garantirDono } = require('../systems/dono/owner');
          await garantirDono(interaction.client);
          if (!ehDono(interaction.user.id)) {
            await interaction.reply({
              content: `${emojiText('cadeado')} Os comandos estão bloqueados neste canal. Use um canal permitido.`,
              flags: MessageFlags.Ephemeral,
            });
            return;
          }
        }
        // Cooldown anti-spam: 3s por comando por usuário
        const { emCooldown } = require('../utils/cooldowns');
        const espera = emCooldown(interaction.user.id, interaction.commandName);
        if (espera > 0) {
          await interaction.reply({ content: `${emojiText('relogio')} Aguarde **${espera}s** para usar este comando novamente.`, flags: MessageFlags.Ephemeral });
          return;
        }
        // Logs (categoria Bot): comando utilizado / com erro. Sem guild
        // (DM) o dispatcher ignora sozinho; nunca quebra o comando.
        const { registrarLog } = require('../systems/logs/dispatcher');
        // Juros do banco (1% ao dia, teto 500): creditado na primeira
        // interação do dia, antes do comando rodar. Nunca quebra o
        // comando; o aviso discreto vai depois, só se rendeu algo.
        let juros = null;
        try {
          juros = require('../systems/economia/juros').aplicarJuros(interaction.user.id);
        } catch (err) {
          console.error('[juros] Não consegui aplicar os juros do banco:', err.message);
        }
        try {
          await command.execute(interaction);
          // Missões diárias: progresso automático quando o comando
          // do pool executa sem erro (só execução, não clique de
          // botão). Nunca quebra o comando; aviso discreto só ao
          // completar a missão.
          try {
            const progresso = require('../systems/missoes/store')
              .registrarProgressoComando(interaction.user.id, interaction.commandName);
            if (progresso?.completouAgora && (interaction.replied || interaction.deferred)) {
              await interaction.followUp({
                content: `-# Missão completa: **${progresso.missao.rotulo}** — resgate a recompensa no /missoes.`,
                flags: MessageFlags.Ephemeral,
              }).catch(() => {});
            }
          } catch (err) {
            console.error('[missoes] Não consegui registrar o progresso da missão:', err.message);
          }
          if (juros?.rendimento > 0 && (interaction.replied || interaction.deferred)) {
            let nome = 'moedas';
            try {
              nome = require('../database/config').nomeMoeda(interaction.guildId) || 'moedas';
            } catch {}
            await interaction.followUp({
              content: `-# Seu banco rendeu **${juros.rendimento} ${nome}** de juros hoje (1% ao dia).`,
              flags: MessageFlags.Ephemeral,
            }).catch(() => {});
          }
          registrarLog(interaction.guild, 'bot', 'comando_usado', {
            titulo: `Comando /${interaction.commandName} usado`,
            descricao: `**${interaction.user.username}** usou \`/${interaction.commandName}\` em <#${interaction.channelId}>.`,
            responsavel: { id: interaction.user.id, nome: interaction.user.username, avatar: interaction.user.displayAvatarURL?.() ?? null },
            afetado: null,
            canalId: interaction.channelId,
            chaveDedupe: `cmd-${interaction.user.id}-${interaction.commandName}-${interaction.id}`,
          }).catch(() => {});
        } catch (err) {
          registrarLog(interaction.guild, 'bot', 'comando_erro', {
            titulo: `Erro no comando /${interaction.commandName}`,
            descricao: `**${interaction.user.username}** usou \`/${interaction.commandName}\` e deu erro: ${String(err?.message ?? err).slice(0, 500)}`,
            responsavel: { id: interaction.user.id, nome: interaction.user.username, avatar: interaction.user.displayAvatarURL?.() ?? null },
            afetado: null,
            canalId: interaction.channelId,
            chaveDedupe: `cmd-erro-${interaction.user.id}-${interaction.commandName}-${interaction.id}`,
          }).catch(() => {});
          throw err;
        }
        return;
      }

      // ---- Botões ----
      if (interaction.isButton()) {
        const [acao, ...resto] = interaction.customId.split(':');
        // ---- Botão "Definir lembrete" dos comandos com cooldown
        // (avisa no canal quando liberar). customId novo:
        // btn_lembrete:<comando>:<executor>; o antigo do /daily
        // (btn_daily_lembrete:<executor>) segue aceito para as
        // mensagens já enviadas. Só o dono da resposta ativa o
        // lembrete dele; clique repetido atualiza, nunca duplica.
        if (acao === 'btn_lembrete' || acao === 'btn_daily_lembrete') {
          const comando = acao === 'btn_daily_lembrete' ? 'daily' : resto[0];
          const userId = acao === 'btn_daily_lembrete' ? resto[0] : resto[1];
          const { COMANDOS_LEMBRETE, definirLembrete } = require('../utils/lembretes');
          const cfg = COMANDOS_LEMBRETE[comando];
          if (!cfg || !userId) {
            await interaction.reply({ content: `${emojiText('alarme')} Esse lembrete não está mais disponível.`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (await rejeitarSeOutro(interaction, userId, 'Esse lembrete é de outra pessoa.')) return;
          const r = definirLembrete(comando, userId, {
            channelId: interaction.channelId,
            guildId: interaction.guildId ?? null,
          });
          if (!r.ok) {
            await interaction.reply({ content: `${emojiText('alarme')} Seu ${cfg.nome} já está disponível!`, flags: MessageFlags.Ephemeral });
            return;
          }
          await interaction.reply({
            content: `${emojiText('alarme')} Lembrete ${r.atualizado ? 'atualizado' : 'definido'}. Você será avisado aqui neste canal quando o ${cfg.nome} estiver disponível.`,
            flags: MessageFlags.Ephemeral,
          });
          return;
        }


        // ---- /ajuda: botões Voltar / Começar agora / Atualizar / Fechar ----
        // Só o executor navega (executor no customId, padrão da /loja);
        // painéis antigos sem executor no customId não têm como
        // verificar e seguem sem restrição.
        if (acao === 'btn_ajuda_voltar') {
          if (await rejeitarSeOutro(interaction, resto[0] ?? null, 'Só quem usou o /ajuda pode navegar aqui.')) return;
          await atualizarAjuda(interaction, null);
          return;
        }
        if (acao === 'btn_ajuda_cat') {
          // Atalho de section do hub: btn_ajuda_cat:<categoria>:<executor>
          if (await rejeitarSeOutro(interaction, resto[1] ?? null, 'Só quem usou o /ajuda pode navegar aqui.')) return;
          const categoria = CATEGORIAS[resto[0]]?.tipo === 'categoria' ? resto[0] : null;
          await atualizarAjuda(interaction, categoria);
          return;
        }
        if (acao === 'btn_ajuda_passos' || acao === 'btn_ajuda_passos_acc') {
          if (await rejeitarSeOutro(interaction, resto[0] ?? null, 'Só quem usou o /ajuda pode navegar aqui.')) return;
          await atualizarAjuda(interaction, VISTA_PRIMEIROS_PASSOS);
          return;
        }
        if (acao === 'btn_ajuda_atualizar') {
          if (await rejeitarSeOutro(interaction, resto[1] ?? null, 'Só quem usou o /ajuda pode navegar aqui.')) return;
          const vista = resto[0] === 'menu' ? null : resto[0];
          if (vista && vista !== VISTA_PRIMEIROS_PASSOS && !CATEGORIAS[vista]) {
            await atualizarAjuda(interaction, null);
            return;
          }
          await atualizarAjuda(interaction, vista);
          return;
        }
        if (acao === 'btn_ajuda_fechar') {
          if (await rejeitarSeOutro(interaction, resto[0] ?? null, 'Só quem usou o /ajuda pode navegar aqui.')) return;
          await interaction.deferUpdate().catch(() => {});
          await interaction.message.delete().catch(async () => {
            await interaction.editReply({
              components: [containerTextoV2('-# Painel de ajuda fechado.')],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
          });
          return;
        }

        // ---- /leaderboard: paginação e atualização ----
        // A página viaja no customId (btn_lb_pag:2, btn_lb_atualizar:1);
        // montarLeaderboardImagem corrige a página para dentro dos
        // limites e gera uma NOVA imagem com os dados atuais. O
        // editReply com files substitui a imagem anterior.
        if (acao === 'btn_lb_pag' || acao === 'btn_lb_atualizar') {
          if (await rejeitarSemGuild(interaction)) return;
          // XP desligado depois que o ranking abriu: os botões também
          // desligam (aviso simples com -#, sem embed/container).
          if (!xpLigadoNoServidor(interaction.guild.id)) {
            await interaction.reply({ content: AVISO_XP_DESLIGADO, flags: MessageFlags.Ephemeral });
            return;
          }
          const pagina = paginaDe(resto);
          await interaction.deferUpdate().catch(() => {});
          try {
            // O ranking é de quem está vendo: fundo e Kurova seguem o
            // tema de quem clicou (sem usuário, o visual clássico).
            const visual = getVisualUsuario(interaction.user?.id);
            const { buffer, pagina: paginaFinal, totalPaginas, total } = await montarLeaderboardImagem(interaction.client, interaction.guild, pagina, visual);
            const anexo = new AttachmentBuilder(buffer, { name: `leaderboard-p${paginaFinal}.png` });
            const payload = { files: [anexo] };
            if (total > 0) payload.components = [botoesLeaderboard(paginaFinal, totalPaginas)];
            else payload.components = [];
            await interaction.editReply(payload);
          } catch (err) {
            console.error('[leaderboard] Não consegui atualizar o ranking:', err.message);
            await interaction.editReply({ content: `${emojiText('status_off')} Não foi possível atualizar o ranking. Tente novamente.`, components: [] }).catch(() => {});
          }
          return;
        }

        // ---- /userinfo: botões (Ver avatar / Atualizar) ----
        // Botão antigo (mensagens antigas ainda têm ele) — usa o mesmo embed do Avatar
        if (acao === 'btn_userinfo_avatar') {
          const userId = resto[0];
          const user = await interaction.client.users.fetch(userId).catch(() => null);
          if (!user) {
            await interaction.reply({ content: `${emojiText('status_off')} Não foi possível encontrar esse usuário.`, flags: MessageFlags.Ephemeral });
            return;
          }
          await interaction.reply({ components: [containerAvatar(user, interaction.guildId)], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
          return;
        }

        if (acao === 'btn_userinfo_atualizar') {
          const userId = resto[0];
          const user = await interaction.client.users.fetch(userId).catch(() => null);
          if (!user) {
            await interaction.reply({ content: `${emojiText('status_off')} Não foi possível encontrar esse usuário.`, flags: MessageFlags.Ephemeral });
            return;
          }
          await interaction.update({
            embeds: [embedCarregando(user.username, interaction.guildId)],
            components: [],
          });
          const res = await montarEmbedUserinfo(
            interaction.client,
            interaction.guild,
            userId,
            interaction.user,
          );
          if (!res) {
            await interaction.editReply({ content: `${emojiText('status_off')} Não foi possível encontrar esse usuário.`, embeds: [], components: [] });
            return;
          }
          await interaction.editReply({
            content: res.aviso ?? undefined,
            embeds: [res.embed],
            components: res.components,
          });
          return;
        }

        // ---- /perfil: botão Atualizar ----
        // Regenera o cartão com dados frescos editando a mesma
        // mensagem (troca o anexo). Só quem executou o /perfil
        // atualiza a visualização; cooldown de 5s por usuário.
        if (acao === 'btn_perfil_atualizar') {
          const [executorId, alvoId] = resto;
          if (await rejeitarSeOutro(interaction, executorId, 'Só quem usou o /perfil pode atualizar este cartão.')) return;
          const perfilCmd = require('../commands/geral/perfil');
          const espera = perfilCmd.esperaAtualizarPerfil(interaction.user.id);
          if (espera > 0) {
            await interaction.reply({
              content: `${emojiText('relogio')} Aguarde **${espera}s** para atualizar o perfil de novo.`,
              flags: MessageFlags.Ephemeral,
            });
            return;
          }
          const user = alvoId === interaction.user.id
            ? interaction.user
            : await interaction.client.users.fetch(alvoId).catch(() => null);
          if (!user) {
            await interaction.reply({
              content: `${emojiText('status_off')} Não foi possível encontrar esse usuário.`,
              flags: MessageFlags.Ephemeral,
            });
            return;
          }
          await interaction.deferUpdate().catch(() => {});
          const payload = await perfilCmd.montarPayloadPerfil(user, interaction.guildId, executorId);
          await interaction.editReply(payload).catch(async () => {
            await interaction.followUp({
              content: `${emojiText('status_off')} Não foi possível atualizar o perfil. Tente novamente.`,
              flags: MessageFlags.Ephemeral,
            }).catch(() => {});
          });
          return;
        }
        return;
      }


      // ---- /ajuda: trocar de categoria ----
      // O menu antigo não tinha handler e não fazia nada; o customId
      // foi mantido, então painéis antigos voltam a funcionar.
      if (interaction.isStringSelectMenu() && (interaction.customId === 'menu_ajuda' || interaction.customId.startsWith('menu_ajuda:'))) {
        const executorId = interaction.customId.split(':')[1] ?? null;
        if (await rejeitarSeOutro(interaction, executorId, 'Só quem usou o /ajuda pode navegar aqui.')) return;
        const valor = interaction.values[0];
        if (!CATEGORIAS[valor]) {
          await atualizarAjuda(interaction, null);
          return;
        }
        await atualizarAjuda(interaction, valor);
        return;
      }

      // ---- /caixa: escolher o nível no select menu ----
      // Só o executor compra na resposta dele (executor no
      // customId). Abre direto ao escolher, igual à /roleta; o
      // cooldown compartilhado de 6h é gravado antes de aplicar,
      // então clique duplo cai no cooldown e não debita de novo.
      if (interaction.isStringSelectMenu() && interaction.customId.startsWith('menu_caixa:')) {
        const executorId = interaction.customId.split(':')[1] ?? null;
        if (await rejeitarSeOutro(interaction, executorId, 'Só quem usou o /caixa pode comprar aqui.')) return;
        const {
          CAIXAS, abrirCaixa, painelCaixaCooldown, painelCaixaResultado, painelCaixaSaldo,
        } = require('../systems/economia/atividades');
        const nivel = interaction.values[0];
        if (!CAIXAS[nivel]) {
          await interaction.reply({ content: `${emojiText('presente')} Essa caixa não está mais disponível. Use o /caixa novamente.`, flags: MessageFlags.Ephemeral });
          return;
        }
        const r = abrirCaixa({
          userId: interaction.user.id,
          nivel,
          guildId: interaction.guildId,
          sistemaId: interaction.client.user.id,
        });
        if (!r.ok && r.motivo === 'cooldown') {
          await interaction.update({
            components: [painelCaixaCooldown({ userId: interaction.user.id, faltaMs: r.faltaMs })],
            flags: MessageFlags.IsComponentsV2,
          });
          return;
        }
        if (!r.ok) {
          // Saldo insuficiente: aviso efêmero, o menu continua aberto
          // para escolher um nível mais barato (cooldown intacto).
          await interaction.reply({
            components: [painelCaixaSaldo({
              guildId: interaction.guildId, antes: r.antes, preco: r.preco, rotulo: CAIXAS[nivel].rotulo,
            })],
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
          });
          return;
        }
        await interaction.update({
          components: [painelCaixaResultado({ userId: interaction.user.id, guildId: interaction.guildId, r })],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }

      // ---- /userinfo: menu "Mais informações" ----
      if (interaction.isStringSelectMenu() && interaction.customId.startsWith('menu_userinfo_mais:')) {
        const userId = interaction.customId.split(':')[1];
        const escolha = interaction.values[0];
        const user = await interaction.client.users.fetch(userId).catch(() => null);
        if (!user) {
          await interaction.reply({ content: `${emojiText('status_off')} Não foi possível encontrar esse usuário.`, flags: MessageFlags.Ephemeral });
          return;
        }
        await user.fetch().catch(() => {});
        const member = interaction.guild
          ? (interaction.guild.members.cache.get(userId)
            ?? await interaction.guild.members.fetch(userId).catch(() => null))
          : null;
        const perfil = getPerfil(userId);

        if (escolha === 'avatar') {
          await interaction.reply({ components: [containerAvatar(user, interaction.guildId)], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
          return;
        }
        if (escolha === 'tag') {
          const nomeServidor = member?.nickname ?? member?.user?.username ?? user.username;
          await interaction.reply({ content: `**Tag de servidor de ${user.username}:** ${nomeServidor}`, flags: MessageFlags.Ephemeral });
          return;
        }
        if (escolha === 'cores') {
          const corPerfil = user.accentColor ? `#${user.accentColor.toString(16).padStart(6, '0')}` : '—';
          const corCargo = member?.displayHexColor && member.displayHexColor !== '#000000' ? member.displayHexColor : '—';
          await interaction.reply({ content: `**Cores do perfil de ${user.username}:**\n• **Cor do perfil:** \`${corPerfil}\`\n• **Cor do cargo:** \`${corCargo}\``, flags: MessageFlags.Ephemeral });
          return;
        }
        if (escolha === 'nomes') {
          const anteriores = (perfil.nomes ?? []).slice(0, -1);
          const texto = anteriores.length
            ? anteriores.map((n) => `• **${n.nome}** — <t:${Math.floor(new Date(n.em).getTime() / 1000)}:R>`).join('\n')
            : 'A Kurova ainda não viu nenhum nome anterior. Ela começa a registrar a partir de agora.';
          await interaction.reply({ content: `**Nomes anteriores de ${user.username}:**\n${texto}`, flags: MessageFlags.Ephemeral });
          return;
        }
        if (escolha === 'icones') {
          const anteriores = (perfil.avatares ?? []).slice(0, -1);
          const texto = anteriores.length
            ? anteriores.map((a, i) => `• [Avatar ${i + 1}](<${a.url}>) — <t:${Math.floor(new Date(a.em).getTime() / 1000)}:R>`).join('\n')
            : 'A Kurova ainda não viu nenhum avatar anterior. Ela começa a registrar a partir de agora.';
          await interaction.reply({ content: `**Ícones antigos de ${user.username}:**\n${texto}`, flags: MessageFlags.Ephemeral });
          return;
        }
        if (escolha === 'banners') {
          const anteriores = (perfil.banners ?? []).slice(0, -1);
          const texto = anteriores.length
            ? anteriores.map((b, i) => `• [Banner ${i + 1}](<${b.url}>) — <t:${Math.floor(new Date(b.em).getTime() / 1000)}:R>`).join('\n')
            : 'A Kurova ainda não viu nenhum banner anterior. Ela começa a registrar a partir de agora.';
          await interaction.reply({ content: `**Banners antigos de ${user.username}:**\n${texto}`, flags: MessageFlags.Ephemeral });
          return;
        }
        if (escolha === 'mensagens') {
          const ultimas = (perfil.mensagens ?? []).slice().reverse();
          const texto = ultimas.length
            ? ultimas.map((m) => `• ${m.conteudo ? `"${m.conteudo}"` : '(sem texto)'} — <#${m.canalId}> <t:${Math.floor(new Date(m.em).getTime() / 1000)}:R>`).join('\n')
            : 'A Kurova ainda não viu nenhuma mensagem dessa pessoa.';
          await interaction.reply({ content: `**Últimas mensagens de ${user.username}:**\n${texto}`, flags: MessageFlags.Ephemeral });
          return;
        }
        if (escolha === 'call') {
          const call = perfil.ultimaCall;
          const texto = call
            ? `• **#${call.canalNome}** — entrou <t:${Math.floor(new Date(call.entrouEm ?? call.saiuEm).getTime() / 1000)}:R>${call.saiuEm ? `, saiu <t:${Math.floor(new Date(call.saiuEm).getTime() / 1000)}:R>` : ' (ainda na call)'}`
            : 'A Kurova ainda não viu nenhuma call dessa pessoa.';
          await interaction.reply({ content: `**Última call de ${user.username}:**\n${texto}`, flags: MessageFlags.Ephemeral });
          return;
        }
        if (escolha === 'servidores') {
          const nomes = [];
          for (const guild of interaction.client.guilds.cache.values()) {
            const m = await guild.members.fetch(userId).catch(() => null);
            if (m) nomes.push(guild.name);
          }
          const texto = nomes.length
            ? nomes.map((n) => `• **${n}**`).join('\n')
            : 'Nenhum servidor em comum com a Kurova além deste.';
          await interaction.reply({ content: `**Servidores de ${user.username} com a Kurova (${nomes.length}):**\n${texto}`, flags: MessageFlags.Ephemeral });
          return;
        }
        if (escolha === 'historico') {
          const hist = (perfil.historico ?? []).slice().reverse();
          const texto = hist.length
            ? hist.map((h) => `• **${h.por}** — <t:${Math.floor(new Date(h.em).getTime() / 1000)}:R>`).join('\n')
            : 'Nenhuma visualização registrada ainda.';
          await interaction.reply({ content: `**Histórico de visualizações de ${user.username}:**\n${texto}`, flags: MessageFlags.Ephemeral });
          return;
        }
        await interaction.reply({
          content: `${emojiText('status_off')} Esta opção não está mais disponível. Use o /userinfo novamente.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      // ---- /userinfo: ver outro membro ----
      if (interaction.isUserSelectMenu() && interaction.customId === 'select_userinfo_membro') {
        const userId = interaction.values[0];
        const resolvido = interaction.users?.get(userId) ?? null;
        const user = resolvido ?? await interaction.client.users.fetch(userId).catch(() => null);
        if (!user) {
          await interaction.reply({ content: `${emojiText('status_off')} Não foi possível encontrar esse usuário.`, flags: MessageFlags.Ephemeral });
          return;
        }
        await interaction.update({
          embeds: [embedCarregando(user.username, interaction.guildId)],
          components: [],
        });
        const res = await montarEmbedUserinfo(
          interaction.client,
          interaction.guild,
          userId,
          interaction.user,
          resolvido,
          // O menu de membros resolve o membro junto (data de entrada).
          interaction.members?.get(userId) ?? undefined,
        );
        if (!res) {
          await interaction.editReply({ content: `${emojiText('status_off')} Não foi possível encontrar esse usuário.`, embeds: [], components: [] });
          return;
        }
        await interaction.editReply({
          content: res.aviso ?? undefined,
          embeds: [res.embed],
          components: res.components,
        });
        return;
      }
    } catch (err) {
      // Interação expirada (10062): o usuário clicou tarde demais e
      // não há como responder — só ignora, sem erro no chat.
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação:', err);
      await responderErroInteracao(interaction);
    }
  },
};
