import type { DesktopBridge } from '../shared/models'

declare global {
  interface Window {
    legalDesk: DesktopBridge
  }
}

export {}
