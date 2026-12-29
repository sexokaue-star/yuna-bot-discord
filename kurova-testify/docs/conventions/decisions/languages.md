# Portuguese names and descriptions first, eight more languages in the menus and refusals

Portuguese is Kurova's own language and the default everywhere; the dashboard's other languages — English, German,
Spanish, French, Italian, Russian, Dutch and Japanese — reach the bot in two places. Four things about it are
load-bearing:

- **Portuguese names are real names, not just labels.** Every command, subcommand, option and choice carries a
  `pt-BR` name localisation from `assets/locales/command-names/pt.json` (choices from `pt-choices.json`), registered
  with Discord alongside the description localisations, so a reader whose Discord is in Portuguese sees `/banir`,
  `/ajuda` and `/advertir criar` in the slash menu. The Portuguese top-level name is also a prefix alias (`k!banir`)
  and Portuguese subcommand names match after the prefix, so the typed form agrees with the menu. The internal English
  name stays the one key everything is filed, toggled and searched by; other languages keep English names with
  translated descriptions. The website's command page and `docs/commands.pt.md` follow the same rule: names and
  descriptions in the site's language, Portuguese names only in Portuguese. `commandStrings` files each description under a key —
  `warn`, `warn create`, `warn create --reason`, `menu: Warn` — and `npm run i18n:commands` writes them to
  `assets/locales/commands/en.json`, which translators work from. Owner commands are left out; only owners see them.
- **A translation is checked against the bot, not trusted.** `commandLocales.test.ts` fails when `en.json` no longer
  matches the registry, when a language misses or keeps a stale key, when a string passes Discord's 100 characters (32
  for an action's name), or when a code span such as `` `all` `` or `` `/automod list` `` was translated, since those
  are typed as written. Spanish is registered for Spain and Latin America alike (`DISCORD_LOCALES`).
- **The replies every command can give are translated; a command's own replies are not, yet.** `REPLIES` in
  `src/config/replies.ts` holds the gates' refusals, the cooldown, the blacklist notice and the apology with its
  reference, typed `Record<BotLanguage, Record<ReplyKey, string>>` so a language missing a key is a compile error.
  `say(language, key, values)` fills `{name}`; `replies.test.ts` fails on a placeholder or code span a language
  changed. What is filled in is in the reader's language too: `permissionName` reads `PERMISSION_NAMES` in
  `src/config/permissionNames.ts`, and `durationIn` writes a cooldown with `Intl`, so a German refusal never reads
  "manage roles" or "12s". `commandLocales.test.ts` walks every permission a command, subcommand or action declares
  and fails on one a language has no name for. Everything else a command says is still English.
- **The reader's language comes from Discord.** `readerLanguage` takes an interaction's `locale` — the reader's own
  Discord language — and falls back to the server's `preferredLocale`, which is all a prefix command has, then to
  Portuguese for any language the bot does not speak. Nothing is stored and nothing is asked.
