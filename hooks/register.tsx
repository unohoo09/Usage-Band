import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

// One reading of the weekly (seven_day) window: t = when read, w = percent used, r = when the window resets (all ms).
type Reading = { t: number; w: number; r: number }

const tick = atom({ plugin: 'usage-band', key: 'tick' } as const, 0)

const DAY = 86400000
const SHARE = 100 / 7
const KEY = 'readings'
const REPO_LOG = 'local/usage.jsonl' // optional seed, relative to the working directory: only sessions in the repository find it
const TRACK = '#1C1C1C'
// covered: over its own seventh, yet the week at the day's end is within the running allowance (input
// 2026-11-11T18:29:25+01:00); over: past the running allowance too.
const FILL = { past: '#378239', today: '#273F59', over: '#8E6004', covered: '#5B3A8C' }
const WEEK_FILL = '#257DE0' // the week row under the day bars
const TEXT = '#CCCCCC' // light grey (input 2026-11-11T01:23:55+01:00, kept in 2026-11-11T02:12:36+01:00)
const NOW_W = 2 // width in px of the time line on the week row, drawn in TEXT
const REDRAW_MS = 5 * 60000 // redraw so the time line moves while the session is idle (1 px is about 15 minutes)
// The system's own font, as the band first had it (input 2026-11-11T02:20:08+01:00); README.md.
const FONT = "system-ui,'Segoe UI',sans-serif"
const CELL_PX = 8 // pixels per terminal cell on the desktop; right on screen (README.md)
const PROBE = false // true shows three rows A (Box), B (Svg), C (interactive Svg): the probe that showed the desktop slot draws the grey container
const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const fmt = (x: number) => (Math.round(x * 10) / 10).toString()

async function load($: any): Promise<Reading[]> {
  try {
    const v = await $.store.get(KEY)
    return Array.isArray(v) ? (v as Reading[]) : []
  } catch {
    return []
  }
}

async function save($: any, rows: Reading[]) {
  rows.sort((a, b) => a.t - b.t)
  const cutoff = Date.now() - 21 * DAY
  const kept = rows.filter(x => x.t > cutoff).slice(-3000)
  try {
    await $.store.set(KEY, kept)
  } catch {}
}

// Weekly percent at moment T inside the window [start, start + 7 days], from the readings of that window.
function boundary(rows: Reading[], start: number, T: number): number | undefined {
  if (T <= start) return 0
  let before: Reading | undefined
  let after: Reading | undefined
  for (const x of rows) {
    if (x.t <= T) before = x
    else {
      after = x
      break
    }
  }
  if (before && after) {
    const f = (T - before.t) / Math.max(1, after.t - before.t)
    return before.w + (after.w - before.w) * f
  }
  if (before) return before.w
  if (after) {
    const f = (T - start) / Math.max(1, after.t - start)
    return after.w * Math.max(0, Math.min(1, f))
  }
  return undefined
}

export const register: Register = (on, options) => {
  on('session.start', async ($, e, next) => {
    // The time line moves with the clock, not with readings: redraw on a timer (a reload cancels it and starts anew).
    $.clock.every(REDRAW_MS, () => {
      void update($, tick, n => (n ?? 0) + 1)
    })
    // Seed history from this repository's usage log when it exists (optional fallback).
    try {
      const text: string = await $.fs.read(REPO_LOG)
      const rows = await load($)
      const have = new Set(rows.map(x => x.t))
      let added = false
      for (const line of text.split('\n')) {
        try {
          const j = JSON.parse(line)
          if (typeof j.weekly !== 'number' || !j.resets) continue
          const t = Date.parse(j.t)
          const r = Date.parse(j.resets)
          if (isNaN(t) || isNaN(r) || have.has(t)) continue
          rows.push({ t, w: j.weekly, r })
          have.add(t)
          added = true
        } catch {}
      }
      if (added) await save($, rows)
    } catch {}
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    const w = e.rateLimits.find(x => x.kind === 'seven_day')
    if (w && w.resetsAt) {
      const r = Date.parse(w.resetsAt)
      const t = await $.clock.now()
      if (!isNaN(r)) {
        const rows = await load($)
        const last = [...rows].reverse().find(x => Math.abs(x.r - r) < 600000)
        // keep a reading when the percent moved, or every 30 minutes, so past days can be interpolated
        if (!last || last.w !== w.percentUsed || t - last.t > 1800000) {
          rows.push({ t, w: w.percentUsed, r })
          await save($, rows)
        }
        await update($, tick, n => (n ?? 0) + 1)
      }
    }
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    await read($, tick)
    if (e.props.hasSurvey) return next(e)
    const all = await load($)
    if (all.length === 0) return next(e)
    const now = await $.clock.now()
    // the current window: the latest reading's reset time
    const latest = all.reduce((a, b) => (b.t > a.t ? b : a))
    const R = latest.r
    if (now >= R + 600000) return next(e) // that week is over and nothing newer is known
    const rows = all.filter(x => Math.abs(x.r - R) < 600000).sort((a, b) => a.t - b.t)
    const start = R - 7 * DAY
    const today = Math.min(7, Math.max(1, Math.floor((now - start) / DAY) + 1))
    const weekly = latest.w

    const { Box, Text } = $.ui.resolve(e)
    const segs: any[] = []
    const tips: any[] = []
    const days: { name: string; frac: number; isOver: boolean; isCovered: boolean; isToday: boolean; used?: number; tip: string }[] = []
    for (let k = 1; k <= 7; k++) {
      const dStart = start + (k - 1) * DAY
      const dEnd = dStart + DAY
      const date = new Date(dStart)
      const name = NAMES[date.getDay()]
      const isFuture = k > today
      const b0 = isFuture ? undefined : boundary(rows, start, dStart)
      const b1 = isFuture ? undefined : k === today ? weekly : boundary(rows, start, dEnd)
      const used = b0 !== undefined && b1 !== undefined ? Math.max(0, b1 - b0) : undefined
      const frac = used === undefined ? 0 : Math.min(1, used / SHARE)
      const isOver = used !== undefined && used > SHARE + 0.05
      const allowed = k * SHARE
      const weekAtEnd = b1
      // Over the day's seventh but the week, at the day's end (today: now), at or under the allowance to that day's end.
      const isCovered = isOver && weekAtEnd !== undefined && weekAtEnd <= allowed + 1e-9
      const fill = Math.round(frac * 100)
      const color = isCovered ? FILL.covered : isOver ? 'warning' : k === today ? 'suggestion' : 'success'
      const overNote = isCovered ? ' (over its share, week within budget)' : isOver ? ' (over, carried share)' : ''
      const tip =
        used === undefined
          ? `${name}: ${isFuture ? 'not started' : 'no reading'} | allowance to end of day ${k}: ${fmt(allowed)}%`
          : `${name}: used ${fmt(used)}% of ${fmt(SHARE)}%${overNote} | week ${fmt(weekAtEnd!)}% | allowance ${fmt(allowed)}% | left ${fmt(allowed - weekAtEnd!)}%`

      days.push({ name, frac, isOver, isCovered, isToday: k === today, used, tip })
      segs.push(
        <Box key={`s${k}`} flexGrow={1} width={1} height={1} backgroundColor="inactive" hover={{ scope: `ub${k}` }}>
          {fill > 0 ? (
            <Box width={`${fill}%`} height={1} backgroundColor={color} justifyContent="flex-end">
              {isOver ? <Text color="inverseText">+</Text> : null}
            </Box>
          ) : null}
        </Box>,
      )
      tips.push(
        <Box key={`t${k}`} position="absolute" top={0} left={0} right={0} display="none" backgroundColor="text" hover={{ scope: `ub${k}`, display: 'flex' }}>
          <Text color="inverseText" wrap="truncate-end"> {tip}</Text>
        </Box>,
      )
    }

    if (e.surface === 'desktop') {
      // Exact design on the desktop: an interactive SVG (CSS :hover, 50 ms transition, rx corners, hex colours).
      const Svg = ($.ui.resolve(e) as any).Svg
      // The Svg element takes CSS pixels only (no percentage), so the width is the band's cells times CELL_PX.
      // viewBox = size in pixels, so the 14 px corners stay true circles at any width.
      const cols = (e.props as any).bodyColumns ?? e.viewport?.columns ?? 90
      const W = Math.max(280, Math.round(cols * CELL_PX))
      const pad = 3
      const gap = 3
      const segW = (W - 2 * pad - 6 * gap) / 7
      const parts = days.map((d, i) => {
        const col = d.isCovered ? FILL.covered : d.isOver ? FILL.over : d.isToday ? FILL.today : FILL.past
        const fillW = (d.frac * segW).toFixed(2)
        const value = d.used === undefined ? '--' : `${fmt(d.used)}%`
        return (
          `<g class="s" transform="translate(${(pad + i * (segW + gap)).toFixed(2)} ${pad})"><title>${d.tip}</title>` +
          `<clipPath id="c${i}"><rect width="${segW.toFixed(2)}" height="22" rx="5.5"/></clipPath>` +
          `<rect width="${segW.toFixed(2)}" height="22" rx="5.5" fill="${TRACK}"/>` +
          `<rect class="f" width="${fillW}" height="22" fill="${col}" clip-path="url(#c${i})"/>` +
          `<text class="a" x="10" y="15">${d.name}</text>` +
          `<text class="b" x="10" y="15">${value}</text>` +
          `</g>`
        )
      })
      // The week as one bar cut into seven: a 3 px row under the day bars, segment i full once the week passes
      // i sevenths (input 2026-11-11T01:07:00+01:00). Rounded ends, since 3 px is too thin for corners.
      const WEEK_Y = pad + 22 + gap
      const weekParts = days.map((_d, i) => {
        const x = (pad + i * (segW + gap)).toFixed(2)
        const frac = Math.min(1, Math.max(0, (weekly - i * SHARE) / SHARE))
        return (
          `<clipPath id="w${i}"><rect x="${x}" y="${WEEK_Y}" width="${segW.toFixed(2)}" height="3" rx="1.5"/></clipPath>` +
          `<rect x="${x}" y="${WEEK_Y}" width="${segW.toFixed(2)}" height="3" rx="1.5" fill="${TRACK}"/>` +
          `<rect x="${x}" y="${WEEK_Y}" width="${(frac * segW).toFixed(2)}" height="3" fill="${WEEK_FILL}" clip-path="url(#w${i})"/>`
        )
      })
      // The time line: today's segment of the week row marked at the share of today gone, the day running from the
      // reset hour like the bars (input 2026-11-11T07:19:52+01:00; from the reset hour, not midnight: the owner's pick).
      // Left of it the week's use is under the even pace, right of it over.
      const dayFrac = Math.min(1, Math.max(0, (now - start - (today - 1) * DAY) / DAY))
      const segX = pad + (today - 1) * (segW + gap)
      const nowX = Math.min(segX + segW - NOW_W, Math.max(segX, segX + dayFrac * segW - NOW_W / 2))
      const nowLine = `<rect x="${nowX.toFixed(2)}" y="${WEEK_Y}" width="${NOW_W}" height="3" fill="${TEXT}"/>`
      const H = WEEK_Y + 3 + pad
      const source =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
        `<style>text{font:12px ${FONT};fill:${TEXT};pointer-events:none}` +
        `.a,.b{transition:opacity 50ms linear}.a{opacity:1}.b{opacity:0}` +
        `.s:hover .a{opacity:0}.s:hover .b{opacity:1}` +
        `.f{transition:filter 50ms linear}.s:hover .f{filter:brightness(0.8)}</style>` +
        // No band background or border of our own: the desktop slot already draws a container (input 2026-11-11T00:56:09+01:00).
        `${parts.join('')}${weekParts.join('')}${nowLine}</svg>`
      if (PROBE) {
        const Lbl = ({ t }: { t: string }) => <Text>{t} </Text>
        return (
          <Box flexDirection="column">
            <Box flexDirection="row" height={1}>
              <Lbl t="A" />
              <Box flexGrow={1} height={1} backgroundColor="#303030">
                <Box width="40%" height={1} backgroundColor="#378239" />
              </Box>
            </Box>
            <Box flexDirection="row">
              <Lbl t="B" />
              <Svg source={source} alt="probe B, plain Svg" width={W} height={28} />
            </Box>
            <Box flexDirection="row">
              <Lbl t="C" />
              <Svg source={source} alt="probe C, interactive Svg" isInteractive width={W} height={28} />
            </Box>
          </Box>
        )
      }
      return <Svg source={source} alt="Weekly usage, seven days" isInteractive width={W} height={H} />
    }

    return (
      <Box width="100%" height={1} flexDirection="row" gap={1}>
        {segs}
        {tips}
      </Box>
    )
  })
}
