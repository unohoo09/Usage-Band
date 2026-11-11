export type Tick = number

declare module 'claude-code' {
  interface PluginState {
    'usage-band': { tick: Tick }
  }
}
