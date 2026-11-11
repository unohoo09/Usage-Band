import { expect, test } from 'claude-code/testing'

// The window of the real store: resets Friday 2026-11-13 19:00 (+01:00), so day 1 starts Friday 2026-11-06 19:00.
const DAY = 86400000
const R = 1794592800000
const START = R - 7 * DAY

// Desktop geometry the mod uses at 100 columns: W 800, pad 3, gap 3, segW (800 - 6 - 18) / 7, week row at y 28.
const SEG_W = (800 - 6 - 18) / 7
const segX = (today: number) => 3 + (today - 1) * (SEG_W + 3)
const lineAt = (x: number) => `<rect x="${x.toFixed(2)}" y="28" width="2" height="3" fill="#CCCCCC"/>`

const BAND = {
  plugin: 'usage-band',
  component: 'AbovePrompt',
  surface: 'desktop',
  props: {
    hasSurvey: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

type Row = { t: number; w: number; r: number }

async function source($: any, on: any, now: number, rows?: Row[]): Promise<string> {
  on('clock.now', () => ({ value: now }))
  on('store.get', () => ({
    value: rows ?? [
      { t: START + 3600000, w: 2, r: R },
      { t: now - 3600000, w: 55, r: R },
    ],
  }))
  const ui = await $.ui.mount(BAND)
  const svg = await ui.find({ type: 'Svg' })
  await ui.unmount()
  return String(svg?.props.source ?? '')
}

test('halfway through day 5 the time line sits in the middle of segment 5', async ($, on) => {
  const s = await source($, on, START + 4.5 * DAY)
  expect(s).toContain(lineAt(segX(5) + SEG_W / 2 - 1))
})

test('just after the reset hour the line sits at the start of the new segment', async ($, on) => {
  const s = await source($, on, START + 2 * DAY + 60000)
  expect(s).toContain(lineAt(segX(3)))
})

test('at the very end of the week the line stays inside segment 7', async ($, on) => {
  const s = await source($, on, R - 1000)
  expect(s).toContain(lineAt(segX(7) + SEG_W - 2))
})

// The fill colour of day k's bar: each day is one <g class="s"> group, in order.
const dayFill = (s: string, k: number) => /class="f"[^>]*fill="(#[0-9A-F]{6})"/.exec(s.split('<g class="s"')[k])?.[1]

test('a day over its seventh is purple while the week is within budget, amber once past it', async ($, on) => {
  // Readings at the day ends: day 1 uses 5 (under), day 2 uses 20 with the week at 25 of 28.57 allowed (covered),
  // day 3 uses 20 with the week at 45 of 42.86 allowed (over); day 4 is today, using 5 so far.
  const at = (days: number, w: number) => ({ t: START + days * DAY, w, r: R })
  const s = await source($, on, START + 3.5 * DAY, [at(1, 5), at(2, 25), at(3, 45), at(3.4, 50)])
  expect(dayFill(s, 1)).toBe('#378239')
  expect(dayFill(s, 2)).toBe('#5B3A8C')
  expect(dayFill(s, 3)).toBe('#8E6004')
  expect(dayFill(s, 4)).toBe('#273F59')
  expect(s.split('<g class="s"')[2]).toContain('week within budget')
})

const at = (days: number, w: number) => ({ t: START + days * DAY, w, r: R })

test('today over its seventh with the week past its allowance is amber', async ($, on) => {
  // The week at 25 when day 2 began; today (day 2) has used 18, the week at 43 is past 2/7 (28.57).
  const s = await source($, on, START + 1.8 * DAY, [at(1, 25), at(1.7, 43)])
  expect(dayFill(s, 2)).toBe('#8E6004')
})

test('today over its seventh with the week within its allowance is purple', async ($, on) => {
  // Day 1 used 3; today (day 2) has used 25, the week at 28 is under 2/7 (28.57).
  const s = await source($, on, START + 1.8 * DAY, [at(1, 3), at(1.7, 28)])
  expect(dayFill(s, 2)).toBe('#5B3A8C')
})

test('the session starts a redraw timer for the moving line', async ($, on) => {
  let period = 0
  on('clock.every', (_: any, e: any) => {
    period = e.ms
    return { value: undefined }
  })
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(period).toBe(5 * 60000)
})
