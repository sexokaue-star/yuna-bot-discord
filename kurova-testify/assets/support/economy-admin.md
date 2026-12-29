---
id: economy-admin
title: Gerenciar a economia como administrador
topic: community
keywords: dar dinheiro, dar xp, redefinir economia, redefinir níveis, apagar tudo, economia do admin, info da economia do servidor, adicionar dinheiro, taxa de pagamento, taxa de xp, dinheiro inicial, desligar roubos, xp em dobro
questions: Como dou dinheiro a alguém? | Como redefino a economia? | Como redefino os níveis de todo mundo? | Como mudo quanto a economia paga? | Como desligo os roubos? | Como faço o XP render mais rápido?
commands: give, reset, economy-info, economy
related: dashboard-members
---
Estes comandos pedem **Administrador**.

- `/dar moedas` adiciona dinheiro à carteira ou ao banco de um membro, e `/dar xp` adiciona XP.
- `/redefinir usuario` apaga a conta de economia de um membro.
- `/redefinir servidor` apaga todas as contas de economia do servidor.
- `/redefinir niveis` apaga todos os níveis do servidor.

O `/info-economia servidor` mostra os totais da economia do servidor.

### Pagamento e taxas
O `/economia configuracoes` pede **Gerenciar Servidor** e muda como a economia e o XP deste servidor se diferenciam dos números da própria {bot}:
- **Pagamento** escala o `/diario`, o `/trabalhar` e o `/mendigar`, de um quarto a três vezes o normal.
- **Novas contas começam com** define a carteira inicial, para as contas abertas dali em diante.
- **Roubos** podem ser desligados, e o `/roubar` passa a ser recusado.
- **XP** escala o que cada mensagem rende antes de qualquer cargo de bônus, e o **tempo entre mensagens com XP** define a espera entre mensagens que rendem XP.

No painel, os três primeiros ficam em **Configuração da economia**, dentro de Economia, e os de XP ficam na página de Níveis.

> **Dica:** No painel, a página de um membro também pode adicionar ou tirar dinheiro e XP. Ela pede **Administrador**, igual ao `/dar`.
