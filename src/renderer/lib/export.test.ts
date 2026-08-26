import { describe, expect, it } from 'vitest'
import { parseCsv, toCsv } from './export'

describe('toCsv', () => {
  it('creates an Excel-compatible UTF-8 CSV and escapes formulas', () => {
    const csv = toCsv(
      ['Nome', 'Observação'],
      [['Ágata Ltda.', '=HYPERLINK("https://example.test")']]
    )

    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('"Ágata Ltda."')
    expect(csv).toContain('"\'=HYPERLINK(""https://example.test"")"')
  })

  it('parses quoted semicolon CSV rows', () => {
    expect(parseCsv('Cliente;Assunto\r\n"Ágata; Comércio";"Ação ""urgente"""')).toEqual([
      ['Cliente', 'Assunto'],
      ['Ágata; Comércio', 'Ação "urgente"']
    ])
  })
})
