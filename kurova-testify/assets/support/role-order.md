---
id: role-order
title: A Kurova não consegue dar ou tirar um cargo
topic: troubleshooting
keywords: hierarquia de cargos, ordem dos cargos, não consegue dar cargo, sem permissão, gerenciar cargos, cargo acima, posição do cargo, recompensa de nível não entregue, cargo automático não funciona
questions: Por que a Kurova não consegue dar um cargo? | A Kurova diz que falta permissão para um cargo | Por que as recompensas de nível não são entregues?
commands: role
related: missing-permissions, level-rewards, auto-role
---
O Discord só deixa um bot gerenciar cargos que fiquem **abaixo do cargo mais alto dele**. Isso afeta recompensas de nível, cargos ao entrar, verificação e o `/cargo`.

### Resolvendo
1. Abra **Configurações do Servidor → Cargos** no Discord.
2. Arraste o cargo da Kurova para cima de todos os cargos que ela deve entregar.
3. Confira se o cargo da Kurova tem **Gerenciar Cargos**.

A tela de níveis do painel avisa quando um cargo que você escolhe fica acima do cargo da Kurova.

> **Dica:** Nenhum bot consegue dar um cargo gerenciado por uma integração, como o cargo de impulsionador do servidor.
