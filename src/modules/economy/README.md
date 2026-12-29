# Economia

Global por usuário (carteira + banco). /saldo, /diario (200, ou o
dailyAmount do servidor), /semanal (700), /mensal (3.000), /trabalhar
(80–200, cooldown 1h), /depositar, /sacar (0 = tudo), /pagar.
Cooldowns persistidos no User; resgate, depósito, saque e transferência
são atômicos (update condicional / transação Prisma), sem saldo negativo.
