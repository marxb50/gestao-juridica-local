import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, resolve } from 'node:path'
import {
  _electron as electron,
  expect,
  test,
  type ElectronApplication,
  type Page
} from '@playwright/test'

const projectDirectory = resolve(import.meta.dirname, '../..')
let application: ElectronApplication
let page: Page
let testDataPath: string
let consoleErrors: string[]

async function launchApplication(): Promise<void> {
  application = await electron.launch({
    args: [projectDirectory],
    cwd: projectDirectory,
    env: {
      ...process.env,
      LEGALDESK_TEST_USER_DATA: testDataPath,
      LEGALDESK_TEST_REFERENCE_DATE: '2026-08-10'
    }
  })
  page = await application.firstWindow()
  consoleErrors = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(error.message))
  await expect(page.getByRole('heading', { name: 'Bom dia, Equipe Demo.' })).toBeVisible({ timeout: 15_000 })
}

test.beforeAll(async () => {
  testDataPath = await mkdtemp(resolve(tmpdir(), 'legaldesk-e2e-'))
  await launchApplication()
})

test.afterAll(async () => {
  await application?.close()
  const isOwnedTemporaryDirectory =
    dirname(testDataPath) === resolve(tmpdir()) && basename(testDataPath).startsWith('legaldesk-e2e-')
  if (isOwnedTemporaryDirectory) await rm(testDataPath, { recursive: true, force: true })
})

test('navigates through the operational areas with a clean console', async () => {
  for (const area of ['Atividades', 'CRM', 'Processos', 'Contatos', 'Agenda', 'Financeiro']) {
    await page.getByRole('button', { name: area, exact: true }).click()
    await expect(page.getByRole('heading', { name: area, exact: true })).toBeVisible()
  }

  expect(consoleErrors).toEqual([])
})

test('creates, edits, completes and deletes a recurring activity with immutable history', async () => {
  await application.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.setSize(1440, 900)
  })
  await page.getByRole('button', { name: 'Atividades', exact: true }).click()
  await page.getByRole('button', { name: 'Nova tarefa', exact: true }).click()
  await page.getByLabel('Título da tarefa').fill('Revisão recorrente E2E')
  await page.getByLabel('Data').fill('2026-08-17')
  await page.getByLabel('Tipo').fill('Revisão')
  await page.getByLabel('Recorrência').selectOption('weekly')
  await page.getByRole('button', { name: 'Salvar tarefa', exact: true }).click()

  await expect(page.getByText('Revisão recorrente E2E', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Editar tarefa Revisão recorrente E2E' }).click()
  await page.getByLabel('Título da tarefa').fill('Revisão semanal E2E')
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click()
  await expect(page.getByText('Revisão semanal E2E', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Concluir tarefa Revisão semanal E2E' }).click()
  await expect(page.getByText('Revisão semanal E2E', { exact: true })).toBeVisible()
  await expect(page.getByText('24 ago. 2026', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: /^Concluídas/ }).click()
  await expect(page.getByText('Revisão semanal E2E', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Histórico', exact: true }).click()
  await expect(page.getByText('Tarefa concluída', { exact: true })).toBeVisible()
  await expect(page.getByText('Tarefa atualizada', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: /^Pendentes/ }).click()
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Excluir tarefa Revisão semanal E2E' }).click()
  await expect(page.getByText('Revisão semanal E2E', { exact: true })).not.toBeVisible()
  await page.getByRole('button', { name: 'Histórico', exact: true }).click()
  await expect(page.getByText('Tarefa excluída', { exact: true })).toBeVisible()
  expect(consoleErrors).toEqual([])
})

test('persists a contact and an opportunity movement in SQLite', async () => {
  await page.getByRole('button', { name: 'Novo contato', exact: true }).first().click()
  await page.getByLabel('Empresa').check()
  await page.getByLabel('Razão social').fill('Ágata Soluções Ltda.')
  await page.getByLabel('E-mail').fill('agata@example.com')
  await page.getByLabel('Telefone').fill('11955550199')
  await page.getByRole('button', { name: 'Salvar contato' }).click()

  await page.getByRole('button', { name: 'Contatos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Ágata Soluções Ltda.' })).toBeVisible()

  await page.getByRole('button', { name: 'CRM', exact: true }).click()
  await page.getByLabel('Mover Nuvem Norte Tecnologia para').selectOption('proposal')
  await expect(page.getByLabel('Mover Nuvem Norte Tecnologia para')).toHaveValue('proposal')

  await application.close()
  await launchApplication()
  await page.getByRole('button', { name: 'Contatos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Ágata Soluções Ltda.' })).toBeVisible()
  await page.getByRole('button', { name: 'CRM', exact: true }).click()
  await expect(page.getByLabel('Mover Nuvem Norte Tecnologia para')).toHaveValue('proposal')
  expect(consoleErrors).toEqual([])
})

test('switches theme without exposing Node to the renderer', async () => {
  const hasNodeProcess = await page.evaluate(() => 'process' in window)
  expect(hasNodeProcess).toBe(false)

  await page.getByRole('button', { name: 'Ativar tema escuro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Ativar tema claro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  expect(consoleErrors).toEqual([])
})

test('creates a process through the complete local flow', async () => {
  await application.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.setSize(1440, 900)
  })
  await page.getByRole('button', { name: 'Processos', exact: true }).click()
  await page.getByRole('button', { name: 'Novo processo', exact: true }).click()
  await page.getByLabel('Assunto do processo').fill('Ação de obrigação de fazer E2E')
  await page.getByRole('button', { name: 'Salvar processo' }).click()

  await expect(page.getByText('Ação de obrigação de fazer E2E', { exact: true })).toBeVisible()
  expect(consoleErrors).toEqual([])
})

test('creates a calendar commitment and displays it in the week', async () => {
  await page.getByRole('button', { name: 'Agenda', exact: true }).click()
  await page.getByRole('button', { name: 'Novo compromisso', exact: true }).click()
  await page.getByLabel('Título').fill('Audiência E2E')
  await page.getByLabel('Data').fill('2026-08-15')
  await page.getByLabel('Início').fill('16:00')
  await page.getByLabel('Fim').fill('17:00')
  await page.getByRole('button', { name: 'Salvar compromisso' }).click()

  await expect(page.getByText('Audiência E2E', { exact: true })).toBeVisible()
  expect(consoleErrors).toEqual([])
})

test('creates a paid financial transaction and updates the list', async () => {
  await page.getByRole('button', { name: 'Financeiro', exact: true }).click()
  await page.getByRole('button', { name: 'Novo lançamento', exact: true }).click()
  await page.getByRole('radio', { name: 'Despesa' }).check()
  await page.getByLabel('Descrição').fill('Custas E2E')
  await page.getByLabel('Valor (R$)').fill('125.50')
  await page.getByLabel('Categoria').fill('Custas')
  await page.getByRole('button', { name: 'Salvar lançamento' }).click()

  await expect(page.getByText('Custas E2E', { exact: true })).toBeVisible()
  await expect(page.locator('.transaction-row').filter({ hasText: 'Custas E2E' })).toContainText('125,50')
  expect(consoleErrors).toEqual([])
})

test('opens contact and process detail drawers', async () => {
  await page.getByRole('button', { name: 'Contatos', exact: true }).click()
  await page.getByRole('button', { name: 'Abrir contato Orbe Café Comércio Ltda.' }).click()
  await expect(page.getByRole('dialog', { name: 'Orbe Café Comércio Ltda.' })).toBeVisible()
  await page.getByRole('button', { name: 'Fechar detalhes' }).click()

  await page.getByRole('button', { name: 'Processos', exact: true }).click()
  await page.getByRole('button', { name: 'Abrir processo Revisão contratual de fornecimento' }).click()
  await expect(page.getByText('Ficha processual', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Fechar detalhes' }).click()
  expect(consoleErrors).toEqual([])
})

test('edits and deletes records from their detail drawers', async () => {
  await page.getByRole('button', { name: 'Processos', exact: true }).click()
  await page.getByRole('button', { name: 'Abrir processo Ação de obrigação de fazer E2E' }).click()
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  await page.getByLabel('Assunto do processo').fill('Processo editado E2E')
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click()
  await expect(page.getByText('Processo editado E2E', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Abrir processo Processo editado E2E' }).click()
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Excluir', exact: true }).click()
  await expect(page.getByText('Processo editado E2E', { exact: true })).not.toBeVisible()

  await page.getByRole('button', { name: 'Agenda', exact: true }).click()
  await page.getByRole('button', { name: 'Abrir compromisso Audiência E2E' }).click()
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  await page.getByLabel('Título').fill('Audiência editada E2E')
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click()
  await expect(page.getByText('Audiência editada E2E', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Abrir compromisso Audiência editada E2E' }).click()
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Excluir', exact: true }).click()

  await page.getByRole('button', { name: 'Financeiro', exact: true }).click()
  await page.getByRole('button', { name: 'Abrir lançamento Custas E2E' }).click()
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  await page.getByLabel('Descrição').fill('Custas editadas E2E')
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click()
  await expect(page.getByText('Custas editadas E2E', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Abrir lançamento Custas editadas E2E' }).click()
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Excluir', exact: true }).click()

  expect(consoleErrors).toEqual([])
})

test('applies and clears operational filters', async () => {
  await page.getByRole('button', { name: 'CRM', exact: true }).click()
  await page.getByRole('button', { name: 'Filtrar', exact: true }).click()
  await page.getByLabel('Área').selectOption({ label: 'Trabalhista' })
  await page.getByLabel('Somente sem contato há 5+ dias').check()
  await page.getByRole('button', { name: 'Limpar', exact: true }).click()
  await expect(page.getByLabel('Área')).toHaveValue('all')

  await page.getByRole('button', { name: 'Agenda', exact: true }).click()
  await page.getByRole('button', { name: 'Filtros', exact: true }).click()
  await page.getByLabel('Tipo').selectOption('deadline')
  await page.getByRole('button', { name: 'Limpar filtros', exact: true }).click()
  await expect(page.getByLabel('Tipo')).toHaveValue('all')
  expect(consoleErrors).toEqual([])
})

test('opens notifications, settings and help with actionable content', async () => {
  await page.getByRole('button', { name: 'Notificações' }).click()
  await expect(page.getByRole('heading', { name: 'Notificações' })).toBeVisible()
  await page.getByRole('button', { name: 'Fechar notificações' }).click()

  await page.getByRole('button', { name: 'Configurações' }).click()
  await expect(page.getByRole('region', { name: 'Dados do programa' })).toBeVisible()
  await expect(page.getByText('Todo o fluxo permanece neste computador.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Fechar configurações' }).click()

  await page.getByRole('button', { name: 'Ajuda e suporte' }).click()
  await expect(page.getByText('Aplicativo totalmente local', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Fechar central de ajuda' }).click()
  expect(consoleErrors).toEqual([])
})

test('imports processes from a semicolon CSV file', async () => {
  await page.getByRole('button', { name: 'Processos', exact: true }).click()
  await page.getByLabel('Selecionar planilha CSV de processos').setInputFiles({
    name: 'processos.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Cliente;Assunto;Área;Fase;Responsável;Número CNJ;Próximo prazo\r\nOrbe Café Comércio Ltda.;Importação E2E;Cível;Conhecimento;Equipe Demo;;2026-08-20')
  })

  await expect(page.getByText('Importação E2E', { exact: true })).toBeVisible()
  await expect(page.getByText('1 processo importado.', { exact: true })).toBeVisible()
  expect(consoleErrors).toEqual([])
})

test('exports contacts to a spreadsheet-safe CSV', async () => {
  await page.getByRole('button', { name: 'Contatos', exact: true }).click()
  await page.getByRole('button', { name: 'Exportar', exact: true }).click()
  await expect(page.getByText('A planilha de contatos foi salva.', { exact: true })).toBeVisible()
  const content = await readFile(resolve(testDataPath, 'legaldesk-contatos-2026-08-10.csv'), 'utf8')

  expect(content).toContain('Orbe Café Comércio Ltda.')
  expect(consoleErrors).toEqual([])
})

test('backs up, resets and restores all local data across restarts', async () => {
  await application.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.setSize(1440, 900)
  })
  await page.getByRole('button', { name: 'Novo contato', exact: true }).first().click()
  await page.getByLabel('Empresa').check()
  await page.getByLabel('Razão social').fill('Sentinela do backup E2E')
  await page.getByLabel('E-mail').fill('sentinela@example.test')
  await page.getByRole('button', { name: 'Salvar contato' }).click()
  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('button', { name: 'Salvar dados' }).click()
  await expect(page.getByText('Dados salvos com sucesso no arquivo escolhido.', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Resetar tudo' }).click()
  await page.getByLabel('Digite RESETAR para confirmar').fill('RESETAR')
  await page.getByRole('button', { name: 'Resetar todos os dados' }).click()
  await expect(page.getByText('Todos os dados locais foram apagados.', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Contatos', exact: true }).click()
  await expect(page.getByText('Sentinela do backup E2E', { exact: true })).not.toBeVisible()
  await application.close()
  await launchApplication()
  await page.getByRole('button', { name: 'Contatos', exact: true }).click()
  await expect(page.getByText('Sentinela do backup E2E', { exact: true })).not.toBeVisible()

  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('button', { name: 'Anexar programa antigo' }).click()
  await expect(page.getByText('Dados do programa antigo anexados com sucesso.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Contatos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Sentinela do backup E2E' })).toBeVisible()

  await application.close()
  await launchApplication()
  await page.getByRole('button', { name: 'Contatos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Sentinela do backup E2E' })).toBeVisible()
  expect(consoleErrors).toEqual([])
})

test('keeps the compact layout and dialogs accessible at 1024px', async () => {
  await application.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.setSize(1024, 720)
  })

  await page.getByRole('button', { name: 'Agenda', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Agenda', exact: true })).toBeVisible()
  for (const area of ['Painel', 'Atividades', 'CRM', 'Processos', 'Contatos', 'Agenda', 'Financeiro']) {
    await expect(page.getByRole('button', { name: area, exact: true })).toBeVisible()
  }

  const calendarOverflow = await page.locator('.calendar-shell').evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
    overflowX: getComputedStyle(element).overflowX
  }))
  expect(calendarOverflow.scrollWidth).toBeGreaterThan(calendarOverflow.clientWidth)
  expect(calendarOverflow.overflowX).toBe('auto')

  await page.getByRole('button', { name: 'Mês', exact: true }).click()
  expect(await page.locator('.calendar-day').count()).toBeGreaterThanOrEqual(35)

  const searchTrigger = page.getByRole('button', { name: /Buscar no escritório/ })
  await searchTrigger.click()
  const searchField = page.getByRole('combobox', { name: 'Buscar em todo o escritório' })
  await expect(searchField).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(page.getByRole('button', { name: 'Fechar busca' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(searchField).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(searchTrigger).toBeFocused()

  expect(consoleErrors).toEqual([])
})
