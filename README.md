# Kurova

Base modular nova: handlers carregam comandos, eventos e componentes automaticamente. Nenhum comando ainda.

## Dashboard
- Site + bot no mesmo serviço: `/` landing, `/auth/login` OAuth Discord (identify+guilds), `/dashboard` servidores, `/dashboard/<guildId>` config por servidor (módulos, boas-vindas, autorole) salva no Neon (`guild_configs`).
- Setup necessário: variável `DISCORD_CLIENT_SECRET` no Render (nunca no chat/repo) e redirect URI `https://yuna-bot-discord-1.onrender.com/auth/callback` em Discord Developer Portal → app Kurova → OAuth2 → Redirects.
- Opcionais: `SESSION_SECRET`, `PUBLIC_URL`.
