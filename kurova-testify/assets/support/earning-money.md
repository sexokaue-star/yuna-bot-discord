---
id: earning-money
title: Formas de ganhar dinheiro
topic: community
keywords: ganhar dinheiro, fazer dinheiro, diário, trabalhar, mendigar, renda, ficar rico, pescar, caçar, juros, renda passiva, recompensas, sequência, sequência diária, explicação
questions: Como ganho dinheiro? | Como funciona a recompensa diária? | De quanto em quanto tempo posso trabalhar?
commands: daily, weekly, monthly, work, beg
related: jobs, casino, robbing, heists, shop
---
- `/diario`: {fact:economy.dailyBase}, mais {fact:economy.dailyStreakBonus} por cada dia da sua sequência, até {fact:economy.dailyMax}; depois é esperar {fact:cooldown.daily}.
- `/semanal`: {fact:economy.weeklyReward}; depois é esperar {fact:cooldown.weekly}.
- `/mensal`: {fact:economy.monthlyReward}; depois é esperar {fact:cooldown.monthly}.
- `/trabalhar`: o pagamento do seu emprego, ou de {fact:economy.workMin} a {fact:economy.workMax} em bicos, se você não tiver um; depois é esperar {fact:cooldown.work}.
- `/mendigar`: até {fact:economy.begMax}; depois é esperar {fact:cooldown.beg}.
- **Vara de pesca** e **Rifle de caça**: compre uma vez na `/loja` e use pelo `/inventario` a cada {fact:cooldown.fish}, no caso da vara, ou {fact:cooldown.hunt}, no caso do rifle.

### Manter a sequência
Resgate o `/diario` de novo em até dois dias depois do último resgate e a sequência cresce, até {fact:economy.dailyStreakCap} dias. Se passar disso, ela recomeça do 1.

### Formas mais arriscadas
Apostar, roubar e fazer assaltos pode render mais, e também pode fazer você perder dinheiro.

### Renda passiva
Estas pagam no seu banco a cada hora, e o `/info-economia conta` mostra o total:
- Casas e negócios da loja.
- Um pet, enquanto ele estiver alimentado e feliz.
- Melhorias do banco, que rendem juros sobre o que você guarda no banco.
