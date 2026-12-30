# One leaderboard command, and no command that only forwards to another

`/leaderboard levels` is the levelling board. There is deliberately no `/levelling leaderboard` — a second name
for the same screen is the overlap this pass removed, not a convenience.

**The board is the top ten and nothing else — there are no pages.** The reader's own row is drawn under the ten
when they are further down (`standingOnBoard`, which reads their figures and their rank in one query), and a note
takes its place when they are not ranked at all — except on an empty board, which already says so. The picture's
alt text carries the same facts, since that is all a screen reader gets.

The same reasoning deleted `/how smart` (a copy of `/fun iq`). A command whose whole body is
"do what that other command does" should be an alias or a subcommand, not a command.

**`/levelling setup` and `/levelling edit` are the exception, and it is deliberate.** They open the same panel
because the panel shows the current configuration — setting up and changing it are one gesture — and people look
for both names. One line each, delegating to one function; not two implementations.
