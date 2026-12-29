# Kurova

A free, open-source Discord bot with a web dashboard: moderation, an economy and casino, levelling, music, tickets,
giveaways, games and community tools. Every command works as a slash command and with a prefix. MIT licensed.

- Website and docs:
- Source code: https://github.com/Kkkermit/Kurova
- Support server: https://discord.gg/Vvsh3cpQKz

## Run it

The bot needs MongoDB and a Discord application. The repository's compose files run both:

```bash
git clone https://github.com/Kkkermit/Kurova.git
cd Kurova
cp .env.example .env    # then fill in DISCORD_TOKEN, DISCORD_CLIENT_ID and the rest
docker compose -f docker-compose.yml -f docker-compose.image.yml up -d
```

The setup guide, /docs/setup, walks through creating the Discord application and every setting,
and the hosting guide, /docs/docker, covers updating, the health check and hosting it elsewhere.

## Tags

- `latest`: the newest release
- `<version>`, such as `2.8.0`: one release, for pinning
- `sha-<commit>`: one build

Images are built for `linux/amd64` and `linux/arm64`, so they run on a Raspberry Pi. The same image is published as
`ghcr.io/kkkermit/testify`, which the compose files use by default; Docker Hub limits how often an anonymous user can
pull.
