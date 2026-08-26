interface BrandMarkProps {
  compact?: boolean
}

export function BrandMark({ compact = false }: BrandMarkProps): React.JSX.Element {
  return (
    <div className={`brand-mark${compact ? ' brand-mark--compact' : ''}`} aria-label="Gestão Jurídica Local">
      <svg className="brand-mark__symbol" viewBox="0 0 42 42" aria-hidden="true">
        <path d="M7 29V12.5L21 5l14 7.5V29L21 37z" />
        <path d="M13 27V16l8-4.3 8 4.3v11l-8 4.3z" />
        <path d="m16.4 24.9 4.6-8.1 4.6 8.1" />
      </svg>
      {!compact && (
        <span className="brand-mark__word">
          <strong>Gestão Jurídica</strong>
          <small>Local</small>
        </span>
      )}
    </div>
  )
}
