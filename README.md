# Kurova v2

Bot público e multi-servidor para Discord, em Node.js + TypeScript + discord.js v14,
com PostgreSQL via Prisma. Cada servidor tem configurações próprias, isoladas por `guildId`.

> Estado: Fase 1 (fundação). A Kurova atual continua no ar separada; esta pasta é a
> evolução da arquitetura, módulo por módulo, sem perder dados.

## Requisitos

- Node.js 20 ou mais novo
- PostgreSQL acessível (local ou hospedado)

## Instalação

```bash
npm install
cp .env.example .env   # preencha token, client id, DATABASE_URL e owner id
npx prisma migrate dev # cria as tabelas no banco
npm run deploy         # registra os comandos slash no Discord
npm run dev            # roda em desenvolvimento
```

Produção:

```bash
npm run build
npm start
```

## Scripts

| Script | O que faz |
|---|---|
| `npm run dev` | Roda com tsx, sem compilar |
| `npm run build` | Compila TypeScript para `dist/` |
| `npm start` | Roda a versão compilada |
| `npm run deploy` | Registra os comandos slash globalmente |
| `npm test` | Testes automatizados (vitest) |
| `npm run typecheck` | Verificação de tipos (`tsc --noEmit`) |

## Estrutura

```
src/
  commands/    comandos slash, por área
  events/      eventos do Discord (guildCreate, interactionCreate...)
  components/  painéis Components V2 e handlers de botão/menu/modal
  database/    Prisma e repositórios (acesso ao banco)
  services/    regra de negócio, separada dos comandos
  structures/  tipos base: Command, Module, ComponentHandler
  utils/       logger, erros, permissões
  config/      validação das variáveis de ambiente
  handlers/    carregamento de comandos/eventos e roteador de componentes
  modules/     um módulo por funcionalidade (moderação, tickets, níveis...)
prisma/        schema do banco, isolado por guildId
tests/         testes automatizados
```

## Segurança

- O token fica só no `.env`, que nunca vai para o Git.
- Configurações de um servidor nunca afetam outro: toda tabela de servidor
  carrega `guildId` e as consultas sempre filtram por ele.
- O painel `/config` exige permissão de administrador do servidor.
