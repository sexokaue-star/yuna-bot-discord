// Evento: mudança de membro — apelido, avatar, cargos e timeout.
// - Apelido/avatar: categoria Membros.
// - Cargos: categoria Membros (adicionado/removido); se o audit log
//   mostrar que foi a equipe (outra pessoa), também vai para
//   Moderação (cargo_equipe).
// - Timeout (communicationDisabledUntil): categoria Moderação.
const { AuditLogEvent, Events } = require('discord.js');
const { registrarLog, buscarResponsavel } = require('../systems/logs/dispatcher');

function infoUsuario(user) {
  return { id: user.id, nome: user.username, avatar: user.displayAvatarURL?.() ?? null };
}

module.exports = {
  name: Events.GuildMemberUpdate,
  async execute(oldMember, newMember) {
    const guild = newMember.guild;
    const cargos = [...(newMember.roles?.cache?.keys?.() ?? [])];

    // Apelido
    if (oldMember.nickname !== newMember.nickname) {
      await registrarLog(guild, 'membros', 'apelido', {
        titulo: `Apelido de ${newMember.user.username} alterado`,
        descricao: `Apelido: **${oldMember.nickname ?? '(nenhum)'}** → **${newMember.nickname ?? '(nenhum)'}**`,
        responsavel: null,
        afetado: infoUsuario(newMember.user),
        chaveDedupe: `apelido-${newMember.id}-${newMember.nickname ?? ''}`,
        cargosMembro: cargos,
      });
    }

    // Avatar do servidor (ou do usuário, quando o cache traz)
    const avatarAntigo = oldMember.avatar ?? oldMember.user.avatar;
    const avatarNovo = newMember.avatar ?? newMember.user.avatar;
    if (avatarAntigo !== avatarNovo) {
      await registrarLog(guild, 'membros', 'avatar', {
        titulo: `Avatar de ${newMember.user.username} alterado`,
        descricao: `O avatar de **${newMember.user.username}** foi alterado.`,
        responsavel: null,
        afetado: infoUsuario(newMember.user),
        chaveDedupe: `avatar-${newMember.id}-${avatarNovo ?? ''}`,
        cargosMembro: cargos,
      });
    }

    // Cargos adicionados / removidos
    const antigos = new Set(oldMember.roles.cache.keys());
    const novos = new Set(newMember.roles.cache.keys());
    const adicionados = [...novos].filter((id) => !antigos.has(id));
    const removidos = [...antigos].filter((id) => !novos.has(id));
    if (adicionados.length > 0 || removidos.length > 0) {
      const resp = await buscarResponsavel(guild, AuditLogEvent.MemberRoleUpdate, newMember.id);
      const pelaEquipe = resp && resp.id && resp.id !== newMember.id;
      for (const roleId of adicionados) {
        const cargo = guild.roles.cache.get(roleId);
        await registrarLog(guild, 'membros', 'cargo_adicionado', {
          titulo: `Cargo adicionado a ${newMember.user.username}`,
          descricao: `O cargo **${cargo?.name ?? roleId}** foi adicionado a **${newMember.user.username}**.`,
          responsavel: resp ? { id: resp.id, nome: resp.nome, avatar: resp.avatar } : null,
          afetado: infoUsuario(newMember.user),
          motivo: resp?.motivo ?? null,
          chaveDedupe: `cargo-add-${newMember.id}-${roleId}`,
          cargosMembro: cargos,
        });
        if (pelaEquipe) {
          await registrarLog(guild, 'moderacao', 'cargo_equipe', {
            titulo: `Equipe adicionou cargo a ${newMember.user.username}`,
            descricao: `**${resp.nome}** adicionou o cargo **${cargo?.name ?? roleId}** a **${newMember.user.username}**.`,
            responsavel: { id: resp.id, nome: resp.nome, avatar: resp.avatar },
            afetado: infoUsuario(newMember.user),
            motivo: resp?.motivo ?? null,
            chaveDedupe: `cargo-equipe-add-${newMember.id}-${roleId}`,
            cargosMembro: cargos,
          });
        }
      }
      for (const roleId of removidos) {
        const cargo = guild.roles.cache.get(roleId);
        await registrarLog(guild, 'membros', 'cargo_removido', {
          titulo: `Cargo removido de ${newMember.user.username}`,
          descricao: `O cargo **${cargo?.name ?? roleId}** foi removido de **${newMember.user.username}**.`,
          responsavel: resp ? { id: resp.id, nome: resp.nome, avatar: resp.avatar } : null,
          afetado: infoUsuario(newMember.user),
          motivo: resp?.motivo ?? null,
          chaveDedupe: `cargo-del-${newMember.id}-${roleId}`,
          cargosMembro: cargos,
        });
        if (pelaEquipe) {
          await registrarLog(guild, 'moderacao', 'cargo_equipe', {
            titulo: `Equipe removeu cargo de ${newMember.user.username}`,
            descricao: `**${resp.nome}** removeu o cargo **${cargo?.name ?? roleId}** de **${newMember.user.username}**.`,
            responsavel: { id: resp.id, nome: resp.nome, avatar: resp.avatar },
            afetado: infoUsuario(newMember.user),
            motivo: resp?.motivo ?? null,
            chaveDedupe: `cargo-equipe-del-${newMember.id}-${roleId}`,
            cargosMembro: cargos,
          });
        }
      }
    }

    // Timeout aplicado / removido
    const tAntigo = oldMember.communicationDisabledUntilTimestamp ?? null;
    const tNovo = newMember.communicationDisabledUntilTimestamp ?? null;
    if (tAntigo !== tNovo) {
      if (tNovo && tNovo > Date.now()) {
        const resp = await buscarResponsavel(guild, AuditLogEvent.MemberUpdate, newMember.id);
        await registrarLog(guild, 'moderacao', 'timeout_aplicado', {
          titulo: `Timeout aplicado em ${newMember.user.username}`,
          descricao: `**${newMember.user.username}** está em timeout até <t:${Math.floor(tNovo / 1000)}:f>.`,
          responsavel: resp ? { id: resp.id, nome: resp.nome, avatar: resp.avatar } : null,
          afetado: infoUsuario(newMember.user),
          motivo: resp?.motivo ?? null,
          chaveDedupe: `timeout-on-${newMember.id}-${tNovo}`,
          cargosMembro: cargos,
        });
      } else if (tAntigo && tAntigo > Date.now()) {
        const resp = await buscarResponsavel(guild, AuditLogEvent.MemberUpdate, newMember.id);
        await registrarLog(guild, 'moderacao', 'timeout_removido', {
          titulo: `Timeout removido de ${newMember.user.username}`,
          descricao: `O timeout de **${newMember.user.username}** foi removido.`,
          responsavel: resp ? { id: resp.id, nome: resp.nome, avatar: resp.avatar } : null,
          afetado: infoUsuario(newMember.user),
          motivo: resp?.motivo ?? null,
          chaveDedupe: `timeout-off-${newMember.id}`,
          cargosMembro: cargos,
        });
      }
    }
  },
};
