import { useId, useState } from 'react'
import type { CostBreakdown, Usage } from '../lib/pricing'
import type { Currency } from '../lib/format'
import { formatCurrency, formatTokens } from '../lib/format'
import type { Language } from '../lib/i18n'
import { translate } from '../lib/i18n'

interface Props {
  breakdown: CostBreakdown
  usage: Usage
  currency: Currency
  language: Language
}

export function CostBreakdownDetails({ breakdown, usage, currency, language }: Props) {
  const [expanded, setExpanded] = useState(false)
  const id = useId()
  const label = translate(language, 'costDetails')

  return (
    <div className="mt-1 text-xs">
      <button
        type="button"
        aria-label={`${label} — ${breakdown.model.name}`}
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded((open) => !open)}
        className="rounded py-1 font-medium text-brand-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:text-brand-100 dark:focus-visible:outline-brand-500"
      >
        {label}
      </button>
      <dl
        id={id}
        hidden={!expanded}
        className="tabular mt-1 space-y-1 text-slate-700 [overflow-wrap:anywhere] dark:text-slate-300"
      >
        <div className="flex flex-wrap justify-between gap-x-2">
          <dt>{translate(language, 'mobileInput')} · {formatTokens(usage.inputTokens)} tokens</dt>
          <dd>{formatCurrency(breakdown.inputCost, currency)}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-x-2">
          <dt>{translate(language, 'mobileOutput')} · {formatTokens(usage.outputTokens)} tokens</dt>
          <dd>{formatCurrency(breakdown.outputCost, currency)}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-x-2 font-semibold">
          <dt>{translate(language, 'tableTotalCost')}</dt>
          <dd>{formatCurrency(breakdown.totalCost, currency)}</dd>
        </div>
      </dl>
    </div>
  )
}
