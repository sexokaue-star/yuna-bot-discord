# A server tunes its XP by rates, never by rewriting the numbers

Two rows on the Levelling page change one record, `servertuning`: an XP rate and the XP cooldown. Three things
about it are load-bearing:

- **The bot's own numbers stay the source; a server only scales them.** A rate is a percentage from `TUNING_RATES`
  and `atRate` applies it, never below one where there was anything to scale, so a boost role's multiplier keeps
  working on top. `DEFAULT_TUNING` must equal `LEVELLING`, which `tuning.test.ts` pins, so a server that tuned
  nothing plays by the numbers the help articles quote.
- **It is read on every message that earns XP, so it is cached** like the prefix and replaced on every write, and a
  stored value no list offers reads as the default (`tuningOf`), so a hand-edited record cannot hand out 1,000% XP.
- **It asks Manage Server, not Administrator.** It changes rates for everybody rather than one member's level,
  which is what `/give` and the member page's level controls ask Administrator for.
