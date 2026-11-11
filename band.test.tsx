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

async function source($: any, on: any, now: number): Promise<string> {
  on('clock.now', () => ({ value: now }))
  on('store.get', () => ({
    value: [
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
