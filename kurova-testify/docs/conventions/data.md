# Data layer

`src/database/models/*.schema.ts` define Mongoose schemas. `src/database/repositories/*.ts` hold every query.
**Commands and handlers use repositories, never models directly.**

Rules:

1. **Counters are atomic.** `$inc` and `findOneAndUpdate`, never read-modify-`save()` on a figure two writers can
   move at once — the original could lose an increment that way. **What belongs together on one record is one
   update.** A one-of slot is claimed in the update that checks it, and a unique index holds the one idea that carries its author's pause (`createIdea`), so two
   presses at once can neither post twice nor claim twice. `recordWarning` counts from its own write the same way.
2. **Claim before you deliver** where the goods are not on the record: take the slot first, and give it back if
   the goods are refused.
3. **`getOrCreate*` never returns null.** Use it when absence should mean "start them off"; use `find*` when
   absence is meaningful.
4. **One collection per shape.** Two models sharing a collection with different shapes was the single worst
   finding in the audit of the original.
5. **A feature's settings have their own schema and repository, and leaving a server forgets them.** Each
   repository exports a `purge<Feature>(guildId)`, and `purgeGuild` in `guildRepository.ts` calls every one when
   the bot is removed. A new feature adds its purge there, and a test that writes its settings, calls
   `purgeGuild` and finds nothing left — `guildRepository.test.ts` does it for the smaller settings at once.
   **The levelling, ticket, verification and giveaway setup is kept on purpose**, with every member record,
   so a server that adds the bot back finds its standings and the setup they hang on; the privacy notice promises
   exactly that (`legal.retentionL2`). Do not add them to `purgeGuild` without changing the notice with them.
   **A field that names a person is listed in `ERASURE`** in `accountRepository.ts`, saying what Delete my data does
   to it; the coverage test fails on a new one that is not (see
   [Delete my data](decisions/delete-my-data.md)).
6. Use `mongodb-memory-server-core` (`tests/helpers/mongo.ts`) when the query itself is under test, and a mocked
   model when it is not.
7. **Mongoose applies defaults on write, not to documents already on disk.** A field added to a schema today does
   not appear on records written yesterday, however `required: true` it is — so the type the schema declares is a
   promise about new writes, not a description of what a `find()` returns. When you add a field, normalise on
   read and type the input for what can actually arrive: `normaliseSettings` in `src/lib/levelling/levelling.util.ts` does
   this, and its `StoredLevelSettings` marks the fields added later as optional. That function is also where the
   levelling system's old single `roleId`/`multiplier` pair is folded into the `boosts` array, so no other file
   knows the old shape existed. **Migrate on read, in one place, with a test per field.**
8. **A setting read on every message or command is cached in a `ReadCache`** (`src/database/readCache.util.ts`):
   the prefix, the blacklist, tuning, toggles, raid, the honeypot, invites, mod mail,
   auto-responders, notices, away notes, levelling, the starboard, voice channels on demand, whether a
   server counts and which channels have a sticky message; so is the status page's month of heartbeats. A repository
   calls `forget` **after** its write, never before, and a read that a write overtook is answered but not kept, so a save
   can never be undone by a slow read putting the old value back. A value that names a person is left out of what is
   kept, or Delete my data has to clear the cache too.
   `isDuplicateKey` and `recordIn` (one record in one server) beside it are the other two helpers every repository
   shares.
9. **Start-up waits up to a minute for every index before it logs in** (`buildIndexes` in
   `src/database/indexes.util.ts`), because a unique index is what stops two first writes at once from making two
   records, and Mongoose says nothing when one fails. The wait has an end because a replica set with a member down
   finishes no index until it is back. The JavaScript bot's records sit in the same collections without a `guildId`, so
   where they refuse a unique index it is built over this version's records alone, by a `$gt` filter, since a lookup
   cannot use a `$type` one. An index that still cannot be built is logged. Taking an index out of a schema leaves it in
   every database that has it, so it also goes in `RETIRED_INDEXES`, which start-up drops.
