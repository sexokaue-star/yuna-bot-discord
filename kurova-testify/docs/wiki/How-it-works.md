Short write-ups of how parts of Kurova are built and why, each with the code it describes. They're on the website's
docs under **How it works**, and in the repository under
[`docs/articles/`](https://github.com/Kkkermit/Kurova/tree/main/docs/articles).

| Article                                                                            | What it covers                                                                            |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [One command, two surfaces](/docs/one-command-two-surfaces)                        | How every command runs as both `/ban` and `t?ban` from one file                           |
| [The negative number that minted money](/docs/a-negative-number-that-minted-money) | A prefix command skipped a limit Discord enforces, and what now holds it on every surface |
| [Switching off a whole feature](/docs/switching-features-off)                      | `DISABLED_FEATURES`, the declaration behind it, and the tests that keep the two in step   |
| [Testing on three operating systems](/docs/testing-on-three-operating-systems)     | Skipping instead of passing, fixture dates, and the path separator that broke Windows     |

## The shape of it

- **One process.** The bot, the website and the dashboard's API all run in one Node.js process, so the dashboard
  reads the bot's live view of Discord and there's no second service to deploy.
- **Three workspaces.** The bot in `src/`, the dashboard (Vite and React) in `dashboard/`, and the types and rules
  both share in `shared/`.
- **One command object, both surfaces.** A command is written once, and `src/core/prefix.ts` is the only file that
  knows prefix commands exist.
- **Layers by job.** Commands and buttons answer people, `src/lib/` holds the rules, and
  `src/database/repositories/` holds every query.

[How the code fits together](https://github.com/Kkkermit/Kurova/blob/main/docs/contributing.md#how-the-code-fits-together) has the
diagram, and [The codebase](/docs/codebase) the full tour.

## Why it's built this way

[`docs/conventions/`](https://github.com/Kkkermit/Kurova/blob/main/docs/conventions/README.md) records each decision
and the reason for it: [`decisions/`](https://github.com/Kkkermit/Kurova/blob/main/docs/conventions/decisions/README.md)
holds the decisions already made, one file per feature, and
[`anti-patterns.md`](https://github.com/Kkkermit/Kurova/blob/main/docs/conventions/anti-patterns.md) the defects in the
original JavaScript bot that the conventions exist to prevent.
