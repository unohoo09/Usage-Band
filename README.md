# Usage Band

A Claude Code mod: seven day bars above the chat box, each day's use of the weekly limit against its seventh, with a
thin week row underneath. Made on 2026-11-11.

## Files
- `hooks/register.tsx`: the whole mod. It keeps one reading of the weekly meter per change (or every 30 minutes) in
  the mod's own store and draws the band from them. If the session's folder holds `local/usage.jsonl` (lines with
  `t`, `weekly`, `resets`), it seeds past readings from it.
- `.claude-plugin/plugin.json`, `hooks/hooks.json`, `types/index.d.ts`: manifest, module list, state contract.
  `.claude-plugin/types/` is written by the app and ignored by Git.

## Loading
- The app loads it from its dev-mods folder, `G:\Claude\.claude\dev-mods\<session id>\`, which holds a directory
  junction to this folder; it reloads when a turn that edited it ends. That folder belongs to one session, so the
  band shows only in that session. Removing the junction (`rmdir`, never a recursive delete) turns it off.
- To show it in every session, the folder has to be named in `CLAUDE_CODE_PLUGIN_DIRS` in the user settings. The
  app's safety check refused that edit when Claude tried it, so the owner would have to make it.

## The look (the owner's choices)
- Each bar shows its day's three-letter name at the left; on hover the name gives way to the day's use (one
  decimal: the meter gives one) and the bar darkens, each with a 50 ms fade. The day's figures show in the picture's
  tooltip.
- A bar is named after the weekday on which it starts, at the weekly reset's hour (a Friday 19:00 reset makes day 1
  "Fri").
- Colours: track #1C1C1C, past days #378239, today #273F59, over the share #8E6004, text light grey #CCCCCC, week row
  #257DE0. Bar corners 5.5 px; the week row is 3 px high with rounded ends, segment k full once the week passes k
  sevenths.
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
