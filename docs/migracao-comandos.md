# Migração de comandos — Kurova live → v2

Data: 2026-12-23. Live: 54 comandos (53 públicos + /dono oculto).
v2 após a migração: 61 comandos (54 do live + /avisos, /diario, /pagar, /sugerir, /nivel-cargo, /painel-ticket, /timeout).

| Comando | Status |
|---|---|
| /afk | migrado nesta fase |
| /ajuda | já existia |
| /antiraid | migrado nesta fase |
| /apostar | migrado nesta fase |
| /autorole | existia na página do /config; comando /autorole adicionado |
| /avatar | já existia |
| /ban | já existia |
| /bio | migrado nesta fase |
| /caixa | migrado nesta fase |
| /casar | migrado nesta fase |
| /caçar | migrado nesta fase |
| /cblock | migrado nesta fase |
| /cla | migrado nesta fase |
| /clear | já existia (live até 500; v2 até 100 por chamada) |
| /config | já existia (painel de módulos) |
| /crime | migrado nesta fase |
| /daily | equivalente /diario já existia; alias /daily adicionado |
| /depositar | já existia |
| /divorciar | migrado nesta fase |
| /dono | migrado nesta fase |
| /extrato | migrado nesta fase |
| /investir | migrado nesta fase |
| /kick | já existia |
| /leaderboard | existia como /top de níveis; renomeado para /leaderboard (live: /top é economia) |
| /lock | migrado nesta fase |
| /loja | migrado nesta fase |
| /mensal | já existia |
| /minerar | migrado nesta fase |
| /missoes | migrado nesta fase |
| /painel | migrado nesta fase |
| /pd | migrado nesta fase |
| /perfil | migrado nesta fase |
| /pescar | migrado nesta fase |
| /pet | migrado nesta fase |
| /ping | já existia |
| /rank | já existia |
| /rep | migrado nesta fase |
| /roleta | migrado nesta fase |
| /roubar | migrado nesta fase |
| /sacar | já existia |
| /saldo | já existia (card canvas virou container) |
| /semanal | já existia |
| /serverinfo | já existia |
| /solicitar | migrado nesta fase |
| /tempban | migrado nesta fase |
| /ticket | existia /painel-ticket; comando /ticket de configuração adicionado |
| /top | migrado nesta fase |
| /trabalhar | já existia (80–200; profissão em /trabalhos) |
| /trabalhos | migrado nesta fase |
| /transferir | equivalente /pagar já existia; alias /transferir adicionado |
| /unban | já existia |
| /unlock | migrado nesta fase |
| /userinfo | já existia |
| /warn | já existia (+ /avisos) |

## Pendentes / simplificações honestas

- /votar (top.gg): não existe no live como comando registrado; segue pendente da verificação no top.gg, nada inventado.
- Cards canvas (/saldo, /perfil, ranking da Arena): viraram containers Components V2 sem accent, mesmos dados.
- Painéis com muitos cliques (loja, pet, clã, pd, antiraid, cblock, painel, dono, investir, trabalhos, missoes, apostar): núcleo migrado via subcomandos/opções; a navegação visual completa dos painéis do live não foi replicada 1:1.
- /apostar campeonato: sem campeonato aberto = mensagem; mata-mata completo do live não migrado. Duelo 5 perguntas, ranking e conquistas migrados.
- /loja: banners/decorações/raçao migrados com preços do catálogo; fundos animados, banner próprio, cores e presets do live não migrados.
- /dono: oculto (default Administrator + só OWNER_ID), estatísticas e ajuste de moedas; seções opções/pedidos do painel do live não migradas.
- /painel: templates boas-vindas/regras/novidades/suporte com texto editável; banner/botões do live não migrados.
- Juros do banco e lembretes de cooldown do live: não migrados nesta fase.
- Dados antigos (JSON do live) ainda não importados: script de migração de dados continua em dry-run, aplicação só com aprovação.
