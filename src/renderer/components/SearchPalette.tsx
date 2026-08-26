import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ContactRound, FileCheck2, Search, Scale, X } from 'lucide-react'
import type { SearchResult } from '../../shared/models'
import { useDialogFocus } from '../lib/useDialogFocus'

interface SearchPaletteProps {
  open: boolean
  onClose: () => void
  onSelect: (result: SearchResult) => void
}

const resultIcons = {
  contact: ContactRound,
  matter: Scale,
  task: FileCheck2
}

export function SearchPalette({ open, onClose, onSelect }: SearchPaletteProps): React.JSX.Element | null {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLElement>(null)

  useDialogFocus(open, dialogRef)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setResults([])
    setActiveIndex(-1)
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 20)
    return () => window.clearTimeout(focusTimer)
  }, [open])

  useEffect(() => {
    setActiveIndex(-1)
  }, [query])

  useEffect(() => {
    if (!open || query.trim().length === 0) {
      setResults([])
      setLoading(false)
      return
    }

    let active = true
    setLoading(true)
    const timer = window.setTimeout(() => {
      void window.legalDesk.search(query.trim()).then((nextResults) => {
        if (active) {
          setResults(nextResults)
          setLoading(false)
        }
      }).catch(() => {
        if (active) {
          setResults([])
          setLoading(false)
        }
      })
    }, 180)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [open, query])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const onSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' && results.length > 0) {
      event.preventDefault()
      setActiveIndex((index) => index >= results.length - 1 ? 0 : index + 1)
    } else if (event.key === 'ArrowUp' && results.length > 0) {
      event.preventDefault()
      setActiveIndex((index) => index <= 0 ? results.length - 1 : index - 1)
    } else if (event.key === 'Enter' && activeIndex >= 0 && results[activeIndex]) {
      event.preventDefault()
      onSelect(results[activeIndex])
    }
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section ref={dialogRef} className="search-palette" role="dialog" aria-modal="true" aria-label="Busca global" tabIndex={-1}>
        <div className="search-palette__input-row">
          <Search size={21} aria-hidden="true" />
          <input
            ref={inputRef}
            role="combobox"
            aria-label="Buscar em todo o escritório"
            aria-controls="search-results"
            aria-expanded={results.length > 0}
            aria-activedescendant={activeIndex >= 0 ? `search-result-${activeIndex}` : undefined}
            aria-autocomplete="list"
            placeholder="Busque por cliente, processo ou tarefa…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onSearchKeyDown}
          />
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fechar busca">
            <X size={18} />
          </button>
        </div>

        <div className="search-palette__body" id="search-results" role="listbox">
          {!query && (
            <div className="search-palette__hint">
              <span>Pesquisa local instantânea</span>
              <p>Encontre contatos, processos e tarefas sem sair da tela atual.</p>
            </div>
          )}
          {loading && <div className="search-palette__loading">Consultando seu escritório…</div>}
          {!loading && query && results.length === 0 && (
            <div className="search-palette__loading">Nenhum resultado para “{query}”.</div>
          )}
          {results.map((result, index) => {
            const Icon = resultIcons[result.type]
            const active = index === activeIndex
            return (
              <button
                type="button"
                role="option"
                id={`search-result-${index}`}
                aria-selected={active}
                className={`search-result${active ? ' is-active' : ''}`}
                key={`${result.type}-${result.id}`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => onSelect(result)}
              >
                <span className="search-result__icon"><Icon size={18} aria-hidden="true" /></span>
                <span><strong>{result.title}</strong><small>{result.subtitle}</small></span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </button>
            )
          })}
        </div>
        <footer className="search-palette__footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> navegar</span>
          <span><kbd>esc</kbd> fechar</span>
        </footer>
      </section>
    </div>
  )
}
