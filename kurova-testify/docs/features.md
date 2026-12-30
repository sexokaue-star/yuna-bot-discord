# What Kurova does

## Features

Kurova is one bot that covers what most servers add several bots for. Every command works as a slash command and with a
prefix (`/ban` and `k!ban`), and a server can switch off anything it doesn't want.

[`commands.md`](commands.md) lists every command, subcommand and alias, and is generated from the code, so it is always
current. In Discord, `/help` shows the same list.

### Moderation

- Ban, softban, kick, time out, lock channels, slowmode, nicknames and roles
- Warnings that escalate: a server chooses what the first, second and third warning do, from a timeout to a ban
- Numbered moderation cases for every warning, timeout, kick and ban, whether it came from a command or the dashboard
- Raid protection: brand-new accounts are held back and staff are told about a sudden wave of joins
- A honeypot: a trap channel where any spam bot or hacked account that posts is removed at once, with its recent
  messages, and sent an invite back
- Ban appeals, written on the website and decided in Discord or on the dashboard
- Mod mail: members message the bot and each conversation becomes a thread staff can answer
- Right-click actions to warn or time out a member, report a message or add it to the starboard
- Discord's own AutoMod filters for words, spam, mentions and links
- Audit logging of 19 kinds of server event: who did it and why, before and after, and buttons to act on it, with a
  channel of its own for any group or event
- Support tickets with panels, claiming, locking, and transcripts kept in Discord and readable on the dashboard

### Levelling

- Levelling with XP, role rewards, XP boosts for chosen roles and drawn rank cards
- A leaderboard of the highest levels in the server
- Each server sets its own XP rate and cooldown

### Community

- Giveaways that keep running through a restart
- Role menus where members pick their own roles
- An idea board that members post to and vote on
- A starboard that reposts popular messages
- Voice channels created when someone joins a lobby, and deleted when they empty
- Invite tracking: whose invite brought each member in
- Reminders, birthdays (day and month only, never the year), polls and away notes
- Auto-responders and scheduled messages
- Welcome cards for new members and a message when someone leaves
- Counting, sticky messages, roles given on join, verification, member-count channels and a self-updating bot
  statistics message

### Everything else

- Information about users, servers, roles, avatars and banners, and personal profiles
- Games: guess the number, guess the Pokémon, fast typing, rock paper scissors and the magic 8-ball
- `/ask`, a help desk that answers from written help articles
- Any command can be switched off for one server, or by the bot's owner for every server
- The slash command menus and the bot's common replies in nine languages, following each person's Discord language
- Notices from the bot's owners, for example when a feature is down; anybody can give one a thumbs up, and only the
  owners see who

## In Discord

The bot draws its own images. These come from the bot's code (`npm run docs:images` redraws them with made-up members).

<table>
<tr>
<td width="50%" align="center"><img alt="A rank card: avatar, level 24, rank 3rd, a progress bar to the next level and a 1.5× XP boost" src="images/bot/rank-card.png"><br><sub><b>/rank</b>: level, rank and progress</sub></td>
<td width="50%" align="center"><img alt="A welcome card: the new member's avatar over the server's background, with their member number" src="images/bot/welcome-card.png"><br><sub><b>Welcome card</b>, sent when someone joins</sub></td>
</tr>
<tr>
<td align="center" valign="top"><img alt="The levels leaderboard: the top ten with medals for the first three and the reader's own row outlined" src="images/bot/leaderboard.png"><br><sub><b>/leaderboard</b>: the top ten, with your own row outlined</sub></td>
</tr>
</table>

## Slash and prefix

Every command works both ways:

```text
/ban user:@someone reason:spamming
k!ban @someone spamming
```

The prefix is `k!` unless a server changes it, and capital letters don't matter, so `K!ajuda` works too. `/prefix` shows
a server's prefix, and anyone with **Manage Server** can change it there, put it back to `k!`, or switch prefix commands
off so only slash commands work.

Many commands also have short names for the prefix, such as `k!lb` for `k!leaderboard`. [`commands.md`](commands.md) lists
them beside each command.

Some slash commands answer only you, which Discord shows as "Only you can see this". An ordinary message can't do that,
so the prefix version replies in the channel and deletes both messages after 20 seconds, with a countdown.

## Command categories

| Category   | What is in it                                                                                 |
| ---------- | --------------------------------------------------------------------------------------------- |
| Moderation | Ban, kick, mute, warn, cases, softban, lock, clear, roles and slowmode                        |
| Info       | User, server and role info, profiles, help, `/ask` and Delete my data                         |
| Settings   | AutoMod, raid protection, the honeypot, audit logging, auto-responders, schedules and welcome |
| Community  | Birthdays, polls, reminders, ideas, the starboard, join to create and more                    |
| Fun        | ASCII art, fake tweets, IQ and other jokes                                                    |
| Levelling  | Rank cards, the levels leaderboard and the levelling settings                                                         |
| Feedback   | Suggestions and bug reports, sent to the bot's developers                                     |
| Games      | Guess the number, guess the Pokémon, fast typing, rock paper scissors, 8-ball                 |
| Giveaways  | Start, end, reroll and delete                                                                 |
| Tickets    | Set up, check and switch off support tickets                                                  |
| Owner      | Commands only the bot's owners can run                                                        |

Discord allows a bot at most 100 slash commands, so some, such as `/game` and `/fun`, hold many subcommands
under one name.
