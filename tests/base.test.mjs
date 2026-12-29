import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Collection, SlashCommandBuilder } from 'discord.js';
import { loadCommands, loadEvents, findComponent } from '../dist/handlers/loader.js';
import { dispatchInteraction } from '../dist/handlers/interaction.js';
import { KurovaClient } from '../dist/structures/client.js';

test('loader carrega comando de subpasta e ignora inválido', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kurova-'));
  await mkdir(join(dir, 'util'));
  await writeFile(join(dir, 'util', 'ping.js'), "export default { data: { name: 'ping' }, execute: async () => {} };");
  await writeFile(join(dir, 'quebrado.js'), 'export default { nada: true };');
  const client = new KurovaClient();
  assert.equal(await loadCommands(client, dir), 1);
  assert.ok(client.commands.has('ping'));
});

test('loader de eventos registra once/on', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kurova-'));
  await writeFile(join(dir, 'ready.js'), "export default { name: 'ready', once: true, execute: () => {} };");
  const client = new KurovaClient();
  assert.equal(await loadEvents(client, dir), 1);
  assert.equal(client.listenerCount('ready'), 1);
});

test('dispatch chama comando e trata erro sem vazar stack', async () => {
  const client = new KurovaClient();
  let called = false;
  client.commands.set('ok', { data: new SlashCommandBuilder().setName('ok').setDescription('ok'), execute: async () => { called = true; } });
  client.commands.set('boom', { data: new SlashCommandBuilder().setName('boom').setDescription('boom'), execute: async () => { throw new Error('segredo'); } });
  const base = { isChatInputCommand: () => true, isButton: () => false, isAnySelectMenu: () => false, isModalSubmit: () => false, isRepliable: () => true, replied: false, deferred: false };
  await dispatchInteraction(client, { ...base, commandName: 'ok', reply: async () => {} });
  assert.ok(called);
  let reply;
  await dispatchInteraction(client, { ...base, commandName: 'boom', reply: async (p) => { reply = p; } });
  assert.match(reply.content, /erro/i);
  assert.doesNotMatch(reply.content, /segredo/);
});

test('componente casa por prefixo do customId', () => {
  const map = new Collection([['ticket:', { prefix: 'ticket:', execute: async () => {} }]]);
  assert.ok(findComponent(map, 'ticket:abrir'));
  assert.equal(findComponent(map, 'loja:abrir'), undefined);
});
