import { randomUUID } from 'node:crypto'
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { z, ZodError } from 'zod'
import {
  calendarEventInputSchema,
  contactInputSchema,
  entityIdSchema,
  exportFileInputSchema,
  financialTransactionInputSchema,
  ipcChannels,
  matterInputSchema,
  moveOpportunitySchema,
  resetConfirmationSchema,
  searchQuerySchema,
  taskInputSchema
} from '../shared/ipc'
import type { LegalDatabase } from './database'

interface IpcRegistrationOptions {
  appVersion: string
  rendererUrl: string
  trustedWebContentsId: number
  testExportDirectory?: string
}

const noArgumentsSchema = z.tuple([])

function backupFileName(date = new Date()): string {
  const timestamp = date.toISOString().replace(/[:T]/g, '-').slice(0, 16)
  return `legaldesk-dados-${timestamp}.jurislocal`
}

async function savePortableBackup(database: LegalDatabase, filePath: string): Promise<void> {
  if (
    database.databasePath !== ':memory:' &&
    path.resolve(filePath).toLocaleLowerCase('en-US') ===
      path.resolve(database.databasePath).toLocaleLowerCase('en-US')
  ) {
    throw new Error('Escolha outro local para salvar a cópia dos dados.')
  }

  const stagingPath = `${database.databasePath}.backup-${randomUUID()}.tmp`
  try {
    await database.backupTo(stagingPath)
    await copyFile(stagingPath, filePath)
  } finally {
    await rm(stagingPath, { force: true })
  }
}

function parseArguments<T>(channel: string, schema: z.ZodType<T>, value: unknown): T {
  try {
    return schema.parse(value)
  } catch (error) {
    if (error instanceof ZodError) {
      throw new Error(`Solicitacao invalida para o canal ${channel}.`, { cause: error })
    }

    throw error
  }
}

function hasExpectedLocation(actualUrl: string, expectedUrl: string): boolean {
  try {
    const actual = new URL(actualUrl)
    const expected = new URL(expectedUrl)

    if (expected.protocol === 'file:') {
      return (
        actual.protocol === 'file:' &&
        actual.host.toLocaleLowerCase() === expected.host.toLocaleLowerCase() &&
        actual.pathname.toLocaleLowerCase() === expected.pathname.toLocaleLowerCase() &&
        actual.search === expected.search
      )
    }

    return actual.origin === expected.origin
  } catch {
    return false
  }
}

function assertTrustedSender(
  event: IpcMainInvokeEvent,
  options: IpcRegistrationOptions
): void {
  const senderUrl = event.senderFrame?.url

  if (
    event.sender.id !== options.trustedWebContentsId ||
    event.senderFrame !== event.sender.mainFrame ||
    senderUrl === undefined ||
    !hasExpectedLocation(senderUrl, options.rendererUrl)
  ) {
    throw new Error('Origem IPC nao autorizada.')
  }
}

export function registerIpcHandlers(
  database: LegalDatabase,
  options: IpcRegistrationOptions
): () => void {
  const registeredChannels = Object.values(ipcChannels)

  for (const channel of registeredChannels) {
    ipcMain.removeHandler(channel)
  }

  ipcMain.handle(ipcChannels.snapshot, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    parseArguments(ipcChannels.snapshot, noArgumentsSchema, arguments_)
    return database.getSnapshot()
  })

  ipcMain.handle(ipcChannels.createContact, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [input] = parseArguments(
      ipcChannels.createContact,
      z.tuple([contactInputSchema]),
      arguments_
    )
    return database.createContact(input)
  })

  ipcMain.handle(ipcChannels.updateContact, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [id, input] = parseArguments(
      ipcChannels.updateContact,
      z.tuple([entityIdSchema, contactInputSchema]),
      arguments_
    )
    return database.updateContact(id, input)
  })

  ipcMain.handle(ipcChannels.deleteContact, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [id] = parseArguments(
      ipcChannels.deleteContact,
      z.tuple([entityIdSchema]),
      arguments_
    )
    database.deleteContact(id)
  })

  ipcMain.handle(ipcChannels.createMatter, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [input] = parseArguments(
      ipcChannels.createMatter,
      z.tuple([matterInputSchema]),
      arguments_
    )
    return database.createMatter(input)
  })

  ipcMain.handle(ipcChannels.updateMatter, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [id, input] = parseArguments(
      ipcChannels.updateMatter,
      z.tuple([entityIdSchema, matterInputSchema]),
      arguments_
    )
    return database.updateMatter(id, input)
  })

  ipcMain.handle(ipcChannels.deleteMatter, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [id] = parseArguments(
      ipcChannels.deleteMatter,
      z.tuple([entityIdSchema]),
      arguments_
    )
    database.deleteMatter(id)
  })

  ipcMain.handle(ipcChannels.createCalendarEvent, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [input] = parseArguments(
      ipcChannels.createCalendarEvent,
      z.tuple([calendarEventInputSchema]),
      arguments_
    )
    return database.createCalendarEvent(input)
  })

  ipcMain.handle(ipcChannels.updateCalendarEvent, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [id, input] = parseArguments(
      ipcChannels.updateCalendarEvent,
      z.tuple([entityIdSchema, calendarEventInputSchema]),
      arguments_
    )
    return database.updateCalendarEvent(id, input)
  })

  ipcMain.handle(ipcChannels.deleteCalendarEvent, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [id] = parseArguments(
      ipcChannels.deleteCalendarEvent,
      z.tuple([entityIdSchema]),
      arguments_
    )
    database.deleteCalendarEvent(id)
  })

  ipcMain.handle(ipcChannels.createFinancialTransaction, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [input] = parseArguments(
      ipcChannels.createFinancialTransaction,
      z.tuple([financialTransactionInputSchema]),
      arguments_
    )
    return database.createFinancialTransaction(input)
  })

  ipcMain.handle(ipcChannels.updateFinancialTransaction, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [id, input] = parseArguments(
      ipcChannels.updateFinancialTransaction,
      z.tuple([entityIdSchema, financialTransactionInputSchema]),
      arguments_
    )
    return database.updateFinancialTransaction(id, input)
  })

  ipcMain.handle(ipcChannels.deleteFinancialTransaction, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [id] = parseArguments(
      ipcChannels.deleteFinancialTransaction,
      z.tuple([entityIdSchema]),
      arguments_
    )
    database.deleteFinancialTransaction(id)
  })

  ipcMain.handle(ipcChannels.moveOpportunity, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [{ id, stage }] = parseArguments(
      ipcChannels.moveOpportunity,
      z.tuple([moveOpportunitySchema]),
      arguments_
    )
    return database.moveOpportunity(id, stage)
  })

  ipcMain.handle(ipcChannels.createTask, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [input] = parseArguments(
      ipcChannels.createTask,
      z.tuple([taskInputSchema]),
      arguments_
    )
    return database.createTask(input)
  })

  ipcMain.handle(ipcChannels.updateTask, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [id, input] = parseArguments(
      ipcChannels.updateTask,
      z.tuple([entityIdSchema, taskInputSchema]),
      arguments_
    )
    return database.updateTask(id, input)
  })

  ipcMain.handle(ipcChannels.deleteTask, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [id] = parseArguments(
      ipcChannels.deleteTask,
      z.tuple([entityIdSchema]),
      arguments_
    )
    database.deleteTask(id)
  })

  ipcMain.handle(ipcChannels.completeTask, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [id] = parseArguments(
      ipcChannels.completeTask,
      z.tuple([entityIdSchema]),
      arguments_
    )
    return database.completeTask(id)
  })

  ipcMain.handle(ipcChannels.search, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [query] = parseArguments(
      ipcChannels.search,
      z.tuple([searchQuerySchema]),
      arguments_
    )
    return database.search(query)
  })

  ipcMain.handle(ipcChannels.saveExport, async (event, ...arguments_) => {
    assertTrustedSender(event, options)
    const [input] = parseArguments(
      ipcChannels.saveExport,
      z.tuple([exportFileInputSchema]),
      arguments_
    )

    let filePath: string
    if (options.testExportDirectory) {
      await mkdir(options.testExportDirectory, { recursive: true })
      filePath = path.join(options.testExportDirectory, input.suggestedName)
    } else {
      const owner = BrowserWindow.fromWebContents(event.sender)
      const dialogOptions = {
        title: 'Salvar exportação local',
        defaultPath: input.suggestedName,
        filters: [{ name: 'Planilha CSV', extensions: ['csv'] }]
      }
      const result = owner
        ? await dialog.showSaveDialog(owner, dialogOptions)
        : await dialog.showSaveDialog(dialogOptions)
      if (result.canceled || !result.filePath) return { status: 'cancelled' as const }
      filePath = result.filePath
    }

    await writeFile(filePath, input.content, { encoding: 'utf8' })
    return { status: 'saved' as const, filePath }
  })

  ipcMain.handle(ipcChannels.saveDataBackup, async (event, ...arguments_) => {
    assertTrustedSender(event, options)
    parseArguments(ipcChannels.saveDataBackup, noArgumentsSchema, arguments_)

    let filePath: string
    if (options.testExportDirectory) {
      await mkdir(options.testExportDirectory, { recursive: true })
      filePath = path.join(options.testExportDirectory, 'legaldesk-dados-teste.jurislocal')
    } else {
      const owner = BrowserWindow.fromWebContents(event.sender)
      const dialogOptions = {
        title: 'Salvar dados locais',
        defaultPath: backupFileName(),
        filters: [{ name: 'Dados da aplicação', extensions: ['jurislocal'] }]
      }
      const result = owner
        ? await dialog.showSaveDialog(owner, dialogOptions)
        : await dialog.showSaveDialog(dialogOptions)
      if (result.canceled || !result.filePath) return { status: 'cancelled' as const }
      filePath = result.filePath
    }

    await savePortableBackup(database, filePath)
    return { status: 'saved' as const, filePath }
  })

  ipcMain.handle(ipcChannels.restoreDataBackup, async (event, ...arguments_) => {
    assertTrustedSender(event, options)
    parseArguments(ipcChannels.restoreDataBackup, noArgumentsSchema, arguments_)

    let filePath: string
    if (options.testExportDirectory) {
      filePath = path.join(options.testExportDirectory, 'legaldesk-dados-teste.jurislocal')
    } else {
      const owner = BrowserWindow.fromWebContents(event.sender)
      const dialogOptions = {
        title: 'Anexar dados do programa antigo',
        filters: [
          { name: 'Dados da aplicação', extensions: ['jurislocal', 'sqlite3', 'db'] }
        ],
        properties: ['openFile' as const]
      }
      const result = owner
        ? await dialog.showOpenDialog(owner, dialogOptions)
        : await dialog.showOpenDialog(dialogOptions)
      if (result.canceled || result.filePaths.length !== 1) return { status: 'cancelled' as const }
      filePath = result.filePaths[0]
    }

    const snapshot = await database.restoreFrom(filePath)
    return { status: 'restored' as const, snapshot }
  })

  ipcMain.handle(ipcChannels.resetAllData, async (event, ...arguments_) => {
    assertTrustedSender(event, options)
    parseArguments(
      ipcChannels.resetAllData,
      z.tuple([resetConfirmationSchema]),
      arguments_
    )
    return database.resetAllData()
  })

  ipcMain.handle(ipcChannels.health, (event, ...arguments_) => {
    assertTrustedSender(event, options)
    parseArguments(ipcChannels.health, noArgumentsSchema, arguments_)
    return {
      ok: true as const,
      version: options.appVersion
    }
  })

  return () => {
    for (const channel of registeredChannels) {
      ipcMain.removeHandler(channel)
    }
  }
}
