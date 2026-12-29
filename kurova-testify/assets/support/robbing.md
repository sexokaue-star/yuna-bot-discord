---
id: robbing
title: Roubar e manter seu dinheiro seguro
topic: community
keywords: roubar, roubo, furtar, roubado, cadeado, proteger carteira, ladrão
questions: Como eu roubo alguém? | Como impeço que me roubem? | Alguém me roubou
commands: rob, deposit
related: bank-and-wallet, shop
---
`/roubar` tenta tirar dinheiro da carteira de outro membro. Depois de uma tentativa, você espera {fact:cooldown.rob} até a próxima.

- Dá certo {fact:economy.robChance} das vezes e leva parte da carteira da pessoa.
- Se der errado, você pode ser multado em até {fact:economy.robFine} da sua própria carteira, perder parte dela para a pessoa que tentou roubar, ou simplesmente sair sem nada.
- O alvo precisa ter pelo menos {fact:economy.robMinWallet} na carteira.

### Ficando seguro
- Dinheiro no banco não pode ser roubado. `/depositar` com a quantidade `all` move sua carteira para lá.
- Um **cadeado** da loja impede um roubo. Ele quebra no processo.
