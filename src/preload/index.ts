import { contextBridge, ipcRenderer } from 'electron'
import { ipcChannels } from '../shared/channels'
import type {
  AppSnapshot,
  CalendarEvent,
  CalendarEventInput,
  Contact,
  ContactInput,
  DataBackupResult,
  DataRestoreResult,
  FinancialTransaction,
  FinancialTransactionInput,
  ExportFileInput,
  ExportFileResult,
  Matter,
  MatterInput,
  DesktopBridge,
  Opportunity,
  OpportunityStage,
  SearchResult,
  Task,
  TaskInput
} from '../shared/models'

const desktopBridge: DesktopBridge = Object.freeze({
  getSnapshot: () =>
    ipcRenderer.invoke(ipcChannels.snapshot) as Promise<AppSnapshot>,
  createContact: (input: ContactInput) =>
    ipcRenderer.invoke(ipcChannels.createContact, input) as Promise<Contact>,
  updateContact: (id: string, input: ContactInput) =>
    ipcRenderer.invoke(ipcChannels.updateContact, id, input) as Promise<Contact>,
  deleteContact: (id: string) =>
    ipcRenderer.invoke(ipcChannels.deleteContact, id) as Promise<void>,
  createMatter: (input: MatterInput) =>
    ipcRenderer.invoke(ipcChannels.createMatter, input) as Promise<Matter>,
  updateMatter: (id: string, input: MatterInput) =>
    ipcRenderer.invoke(ipcChannels.updateMatter, id, input) as Promise<Matter>,
  deleteMatter: (id: string) =>
    ipcRenderer.invoke(ipcChannels.deleteMatter, id) as Promise<void>,
  createCalendarEvent: (input: CalendarEventInput) =>
    ipcRenderer.invoke(ipcChannels.createCalendarEvent, input) as Promise<CalendarEvent>,
  updateCalendarEvent: (id: string, input: CalendarEventInput) =>
    ipcRenderer.invoke(ipcChannels.updateCalendarEvent, id, input) as Promise<CalendarEvent>,
  deleteCalendarEvent: (id: string) =>
    ipcRenderer.invoke(ipcChannels.deleteCalendarEvent, id) as Promise<void>,
  createFinancialTransaction: (input: FinancialTransactionInput) =>
    ipcRenderer.invoke(ipcChannels.createFinancialTransaction, input) as Promise<FinancialTransaction>,
  updateFinancialTransaction: (id: string, input: FinancialTransactionInput) =>
    ipcRenderer.invoke(ipcChannels.updateFinancialTransaction, id, input) as Promise<FinancialTransaction>,
  deleteFinancialTransaction: (id: string) =>
    ipcRenderer.invoke(ipcChannels.deleteFinancialTransaction, id) as Promise<void>,
  moveOpportunity: (id: string, stage: OpportunityStage) =>
    ipcRenderer.invoke(ipcChannels.moveOpportunity, { id, stage }) as Promise<Opportunity>,
  createTask: (input: TaskInput) =>
    ipcRenderer.invoke(ipcChannels.createTask, input) as Promise<Task>,
  updateTask: (id: string, input: TaskInput) =>
    ipcRenderer.invoke(ipcChannels.updateTask, id, input) as Promise<Task>,
  deleteTask: (id: string) =>
    ipcRenderer.invoke(ipcChannels.deleteTask, id) as Promise<void>,
  completeTask: (id: string) =>
    ipcRenderer.invoke(ipcChannels.completeTask, id) as Promise<Task>,
  search: (query: string) =>
    ipcRenderer.invoke(ipcChannels.search, query) as Promise<SearchResult[]>,
  saveExport: (input: ExportFileInput) =>
    ipcRenderer.invoke(ipcChannels.saveExport, input) as Promise<ExportFileResult>,
  saveDataBackup: () =>
    ipcRenderer.invoke(ipcChannels.saveDataBackup) as Promise<DataBackupResult>,
  restoreDataBackup: () =>
    ipcRenderer.invoke(ipcChannels.restoreDataBackup) as Promise<DataRestoreResult>,
  resetAllData: (confirmation: 'RESETAR') =>
    ipcRenderer.invoke(ipcChannels.resetAllData, confirmation) as Promise<AppSnapshot>,
  getHealth: () =>
    ipcRenderer.invoke(ipcChannels.health) as Promise<{
      ok: true
      version: string
    }>
})

contextBridge.exposeInMainWorld('legalDesk', desktopBridge)
