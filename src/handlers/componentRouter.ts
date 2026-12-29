import type { ComponentHandler, ComponentInteraction } from "../structures/types.js";

/**
 * customId no formato "prefixo:parte1:parte2".
 * O prefixo decide o handler; o resto são parâmetros da tela/ação.
 */
export function parseCustomId(customId: string): { prefix: string; parts: string[] } {
  const [prefix, ...parts] = customId.split(":");
  return { prefix: prefix ?? "", parts };
}

export class ComponentRouter {
  private readonly handlers = new Map<string, ComponentHandler>();

  register(handler: ComponentHandler): void {
    if (this.handlers.has(handler.prefix)) {
      throw new Error(`Prefixo de componente duplicado: ${handler.prefix}`);
    }
    this.handlers.set(handler.prefix, handler);
  }

  async route(interaction: ComponentInteraction): Promise<boolean> {
    const { prefix, parts } = parseCustomId(interaction.customId);
    const handler = this.handlers.get(prefix);
    if (!handler) return false;
    await handler.execute(interaction, parts);
    return true;
  }
}
