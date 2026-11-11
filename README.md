# Usage Band

A Claude Code mod: seven day bars above the chat box, each day's use of the weekly limit against its seventh, with a
thin week row underneath. Made on 2026-11-11.

## Files
- `hooks/register.tsx`: the whole mod. It keeps one reading of the weekly meter per change (or every 30 minutes) in
  the mod's own store and draws the band from them. If the session's folder holds `local/usage.jsonl` (lines with
  `t`, `weekly`, `resets`), it seeds past readings from it.
- `.claude-plugin/plugin.json`, `hooks/hooks.json`, `types/index.d.ts`: manifest, module list, state contract.
  `.claude-plugin/types/` is written by the app and ignored by Git.
- `band.test.tsx`: where the time line lands and its redraw timer; run with `claude plugin test <this folder>`.
- `.claude-plugin/marketplace.json`: makes this repository a one-plugin marketplace, so the app installs the mod
  from its GitHub link (2026-11-11T04:39:43+01:00).

## Installing (every session)
- Desktop app: the + next to the prompt box, Plugins, Add marketplace, paste `unohoo09/Usage-Band` (the repository
  link works too), then add the plugin `usage-band`. Terminal: `/plugin install usage-band --marketplace
  unohoo09/Usage-Band`.
- The repository is private: an install works only on a computer whose Git can read it (here Git Credential Manager
  holds the GitHub sign-in).
- An installed copy changes only when `version` in `.claude-plugin/plugin.json` changes. Raise it at every change of
  behaviour or look, then update the plugin in the app (or turn on auto-update for the marketplace).
- The mod's readings live in the app's store under the plugin and marketplace names; renaming either starts it empty.

## Loading while developing
- A zip dropped into the app uploads the mod to the account's "My Uploads" plugins; the app syncs that copy to its
  data folder (`Claude-Data\...\rpm\`) and a session started after the upload loads it, frozen at the zip's version.
  It keeps its own stored readings. A session loads plugins when its process starts: one started before an install
  keeps what it had until the app restarts (2026-11-11T07:27:18+01:00).
- A junction in a session's dev-mods folder (`G:\Claude\.claude\dev-mods\<session id>\`) loads the mod in that one
  session only; the app reloads it when a turn that edited it ends. Removing the junction (`rmdir`, never a recursive
  delete) turns it off.
- With the installed copy on, a dev-mods copy draws a second band: turn the installed one off while testing.

## The look (the owner's choices)
- Each bar shows its day's three-letter name at the left; on hover the name gives way to the day's use (one
  decimal: the day ends are interpolated between readings) and the bar darkens, each with a 50 ms fade.
- The weekly meter reports whole percents. A new day's bar stays empty until the meter passes its value at the day's
  start; its first fill is then about 7% of the bar (1% of the week is 7% of a seventh). Not a fault
  (2026-11-11T19:36:38+01:00).
- Finer figures (two decimals, asked in 2026-11-11T19:39:33+01:00) do not exist to read: the rate-limit headers carry
  a fraction to two places (0.70), and the usage service (`/api/oauth/usage`) whole percents, as the app's own
  gateway notes say. A mod could call that service with `$.session.authorize()`, but only inside a desktop session:
  a `claude -p` run has no sign-in (a probe got 401). Anything finer would be an estimate, not a reading. Offered an
  estimate between meter steps, the owner chose "keep real figures": the bars show only what the meter reports
  (2026-11-11T22:58:16+01:00). The day's figures show in the picture's tooltip.
- A bar is named after the weekday on which it starts, at the weekly reset's hour (a Friday 19:00 reset makes day 1
  "Fri").
- Colours: track #1C1C1C, past days #378239, today #273F59, over the share #8E6004, text light grey #CCCCCC, week row
  #257DE0. Bar corners 5.5 px; the week row is 3 px high with rounded ends, segment k full once the week passes k
  sevenths.
- Over the share, two colours: dark purple #5B3A8C when the day used more than its seventh but the week at the
  day's end (today: now) is at or under the allowance to that day's end, k sevenths; amber #8E6004 once the week is
  past it too (2026-11-11T18:29:25+01:00). The tooltip says which.
- Time line: a 2 px light grey (#CCCCCC) line, 3 px high, in today's segment of the week row, at the share of today
  gone. The day counts from the reset hour like the bars, not from midnight (the owner's pick), so the line marks how
  much of the week's time has passed: blue left of it is under the even pace. It moves on a 5-minute redraw
  (2026-11-11T07:19:52+01:00; seen and approved, 2026-11-11T07:27:18+01:00). Desktop only, like the week row.
- Font: the system's own (system-ui, Segoe UI on Windows) at 12 px. Tried and dropped: Anthropic Serif with Georgia (a
  serif needs more pixels at this size), then Optician Sans; both looked worse.
- Width: the chat box's columns times 8 px (`CELL_PX`), right on screen. The desktop's slot above the prompt draws a
  grey full-width container no mod can remove, so the band has no background or border of its own there.

## Pop-over cards: tried and dropped
- A card above each bar, centred on it, shown only while the pointer is on that bar, one figure per line. It broke in
  basic ways and was dropped; the band went back to its last version before the cards.
- Lessons for a later try. One picture per bar meant seven interactive frames; the app redraws the slot above the
  prompt at every session event, and the frames flickered at each redraw; throttling the mod's own redraws did not
  help. Plain pictures (no `isInteractive`, as github.com/alexeyw/lot-map draws) lose CSS hover and fades. On the
  desktop a negative `left` on an absolute Box is ignored, cards sometimes stayed open after the pointer left, and each
  card had a second box behind it. Cards drawn as pictures in a Box spanning the bar, under a hover scope, did not
  show at all.
- Claude cannot see the result: computer use refuses the Claude app's own window outright, so only a person can look
  at or hover what the mod draws.
