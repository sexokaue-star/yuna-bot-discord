import type { Command } from "../structures/types.js";
import { pingCommand } from "../commands/utility/ping.js";
import { utilityCommands } from "../commands/utility/utility.js";
import { configCommand } from "../commands/admin/config.js";
import { moderationCommands } from "../commands/moderation/moderation.js";
import { sugerirCommand } from "../commands/suggestions/sugerir.js";
import { levelCommands } from "../commands/levels/levels.js";
import { painelTicketCommand } from "../commands/tickets/tickets.js";
import { economyCommands } from "../commands/economy/economy.js";
import { economyExtraCommands } from "../commands/legacy/economyExtra.js";
import { socialCommands } from "../commands/legacy/social.js";
import { systemsCommands } from "../commands/legacy/systems.js";
import { moderationExtraCommands } from "../commands/legacy/moderationExtra.js";

/**
 * Registro explícito de comandos (sem varredura de pasta):
 * erro de import aparece na compilação, não em produção.
 * Novos módulos entram aqui conforme forem criados.
 */
export function loadCommands(): Map<string, Command> {
  const commands = [pingCommand, configCommand, ...utilityCommands, ...moderationCommands, sugerirCommand, ...levelCommands, painelTicketCommand, ...economyCommands, ...economyExtraCommands, ...socialCommands, ...systemsCommands, ...moderationExtraCommands];
  const map = new Map<string, Command>();
  for (const command of commands) {
    if (map.has(command.data.name)) throw new Error(`Comando duplicado: ${command.data.name}`);
    map.set(command.data.name, command);
  }
  return map;
}
