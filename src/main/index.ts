import { app, BrowserWindow, session, type OnHeadersReceivedListenerDetails } from 'electron'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'
import { createDatabase, type LegalDatabase } from './database'
import { registerIpcHandlers } from './ipc'
import { resolveDevelopmentRendererUrl } from './security'

const applicationId = 'br.com.marxb.gestaojuridica'
const currentDirectory = path.dirname(fileURLToPath(import.meta.url))
const developmentRendererUrl = resolveDevelopmentRendererUrl(
  app.isPackaged,
  process.env.ELECTRON_RENDERER_URL
)

let mainWindow: BrowserWindow | null = null
let database: LegalDatabase | null = null
let disposeIpcHandlers: (() => void) | null = null

function createContentSecurityPolicy(): string {
  const developmentConnections = developmentRendererUrl
    ? ` ${new URL(developmentRendererUrl).origin} ws://localhost:* ws://127.0.0.1:*`
    : ''

  return [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob:",
    `connect-src 'self'${developmentConnections}`,
    "media-src 'self' blob:",
    "worker-src 'self' blob:"
  ].join('; ')
}

function replaceHeader(
  headers: Record<string, string[]>,
  name: string,
  value: string
): Record<string, string[]> {
  const result = { ...headers }

  for (const existingName of Object.keys(result)) {
    if (existingName.toLocaleLowerCase() === name.toLocaleLowerCase()) {
      delete result[existingName]
    }
  }

  result[name] = [value]
  return result
}

function secureResponseHeaders(details: OnHeadersReceivedListenerDetails): Record<string, string[]> {
  let headers = details.responseHeaders ?? {}
  headers = replaceHeader(headers, 'Content-Security-Policy', createContentSecurityPolicy())
  headers = replaceHeader(headers, 'X-Content-Type-Options', 'nosniff')
  headers = replaceHeader(headers, 'Referrer-Policy', 'no-referrer')
  headers = replaceHeader(
    headers,
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=()'
  )
  return headers
}

function installSessionSecurity(): void {
  session.defaultSession.setPermissionCheckHandler(() => false)
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false)
  })

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({ responseHeaders: secureResponseHeaders(details) })
  })
}

function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    backgroundColor: '#f4f7fb',
    autoHideMenuBar: true,
    title: 'Gestao Juridica Local',
    webPreferences: {
      preload: path.join(currentDirectory, '../preload/index.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      navigateOnDragDrop: false,
      devTools: !app.isPackaged
    }
  })

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-attach-webview', (event) => {
    event.preventDefault()
  })
  window.webContents.on('will-navigate', (event) => {
    event.preventDefault()
  })
  window.webContents.on('will-redirect', (event) => {
    event.preventDefault()
  })

  window.once('ready-to-show', () => {
    window.show()
  })
  window.on('closed', () => {
    mainWindow = null
  })

  return window
}

function rendererLocation(): { load: () => Promise<void>; url: string } {
  if (developmentRendererUrl) {
    return {
      load: async () => {
        if (mainWindow === null) {
          throw new Error('Janela principal indisponivel.')
        }

        await mainWindow.loadURL(developmentRendererUrl)
      },
      url: developmentRendererUrl
    }
  }

  const rendererPath = path.join(currentDirectory, '../renderer/index.html')
  return {
    load: async () => {
      if (mainWindow === null) {
        throw new Error('Janela principal indisponivel.')
      }

      await mainWindow.loadFile(rendererPath)
    },
    url: pathToFileURL(rendererPath).toString()
  }
}

async function startApplication(): Promise<void> {
  installSessionSecurity()

  database = createDatabase(path.join(app.getPath('userData'), 'gestao-juridica.sqlite3'), {
    referenceDate: !app.isPackaged ? process.env.LEGALDESK_TEST_REFERENCE_DATE : undefined
  })
  mainWindow = createMainWindow()

  const renderer = rendererLocation()
  disposeIpcHandlers = registerIpcHandlers(database, {
    appVersion: app.getVersion(),
    rendererUrl: renderer.url,
    trustedWebContentsId: mainWindow.webContents.id,
    testExportDirectory: !app.isPackaged ? process.env.LEGALDESK_TEST_USER_DATA : undefined
  })

  await renderer.load()
}

function closeApplicationResources(): void {
  disposeIpcHandlers?.()
  disposeIpcHandlers = null
  database?.close()
  database = null
}

const hasSingleInstanceLock = app.requestSingleInstanceLock()

const isolatedTestDataPath = process.env.LEGALDESK_TEST_USER_DATA
if (!app.isPackaged && isolatedTestDataPath) {
  app.setPath('userData', path.resolve(isolatedTestDataPath))
}

if (!hasSingleInstanceLock) {
  app.quit()
} else {
  app.setAppUserModelId(applicationId)

  app.on('second-instance', () => {
    if (mainWindow?.isMinimized()) {
      mainWindow.restore()
    }

    mainWindow?.show()
    mainWindow?.focus()
  })

  app.on('window-all-closed', () => {
    app.quit()
  })

  app.on('will-quit', closeApplicationResources)

  void app
    .whenReady()
    .then(startApplication)
    .catch((error: unknown) => {
      console.error('[GestaoJuridicaLocal] Falha ao iniciar o aplicativo.', error)
      closeApplicationResources()
      app.quit()
    })
}
