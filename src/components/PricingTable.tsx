import { useMemo, useState } from 'react'
import { CostBreakdownDetails } from './CostBreakdownDetails'
import type { CostBreakdown, Usage } from '../lib/pricing'
import { maxTotalCost, costPerTask } from '../lib/pricing'
import type { Currency } from '../lib/format'
import { formatContextWindow, formatCurrency } from '../lib/format'
import type { Language } from '../lib/i18n'
import { translate } from '../lib/i18n'

type SortKey = 'cost' | 'name' | 'input' | 'output' | 'context' | 'costPerTask'

interface Props {
  breakdowns: CostBreakdown[]
  usage: Usage
  currency: Currency
  /** Si fourni, affiche une colonne « Coût / tâche » calculée sur ce nombre de tâches. */
  tasksCount?: number
  /** Référence commune utilisée pour dimensionner les barres de coût. */
  barCeiling?: number
  /** Message affiché quand les filtres ne retournent aucun modèle. */
  emptyMessage?: string
  /** Langue des en-têtes du tableau. Le français est utilisé par défaut. */
  language?: Language
}

function getColumns(language: Language): { key: SortKey; label: string; align: 'left' | 'right' }[] {
  return [
    { key: 'name', label: translate(language, 'tableModel'), align: 'left' },
    { key: 'input', label: translate(language, 'tableInput'), align: 'right' },
    { key: 'output', label: translate(language, 'tableOutput'), align: 'right' },
    { key: 'context', label: translate(language, 'tableContext'), align: 'right' },
    { key: 'cost', label: translate(language, 'tableTotalCost'), align: 'right' },
    { key: 'costPerTask', label: translate(language, 'tableCostPerTask'), align: 'right' },
  ]
}

function sortValue(
  breakdown: CostBreakdown,
  key: SortKey,
  tasksCount: number,
): number | string {
  switch (key) {
    case 'name':
      return breakdown.model.name
    case 'input':
      return breakdown.model.inputPerMTok
    case 'output':
      return breakdown.model.outputPerMTok
    case 'context':
      return breakdown.model.contextWindow ?? -1
    case 'cost':
      return breakdown.totalCost
    case 'costPerTask':
      return costPerTask(breakdown.totalCost, tasksCount)
  }
}

/** Barre de coût relative : rend le classement lisible d'un coup d'œil. */
function CostBar({ ratio }: { ratio: number }) {
  return (
    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
      <div
        className="h-full rounded-full bg-brand-500"
        style={{ width: `${Math.max(ratio * 100, ratio > 0 ? 2 : 0)}%` }}
      />
    </div>
  )
}

function TierNote({ note }: { note: string }) {
  return (
    <abbr
      title={note}
      aria-label={note}
      className="ml-1 cursor-help rounded border border-slate-300 px-1 text-[10px] leading-tight text-slate-500 no-underline dark:border-slate-700 dark:text-slate-400"
    >
      i
    </abbr>
  )
}

function CheapestBadge() {
  return (
    <span
      aria-label="Le moins cher"
      className="ml-2 inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] leading-tight font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
    >
      Le moins cher
    </span>
  )
}

export function PricingTable({
  breakdowns,
  usage,
  barCeiling,
  currency,
  tasksCount,
  emptyMessage,
  language = 'fr',
}: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('cost')
  const [ascending, setAscending] = useState(true)

  const tasks = tasksCount ?? 0
  const columns = getColumns(language).filter((col) => col.key !== 'costPerTask' || tasks > 0)

  const sorted = useMemo(() => {
    return [...breakdowns].sort((a, b) => {
      const left = sortValue(a, sortKey, tasks)
      const right = sortValue(b, sortKey, tasks)
      const delta =
        typeof left === 'string' && typeof right === 'string'
          ? left.localeCompare(right, 'fr')
          : Number(left) - Number(right)
      return ascending ? delta : -delta
    })
  }, [breakdowns, sortKey, ascending, tasks])

  const ceiling = barCeiling ?? maxTotalCost(breakdowns)
  const cheapestCost = Math.min(...breakdowns.map((breakdown) => breakdown.totalCost))

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setAscending((previous) => !previous)
    } else {
      setSortKey(key)
      setAscending(key !== 'context')
    }
  }

  if (breakdowns.length === 0) {
    return (
      <p
        role="status"
        className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400"
      >
        {emptyMessage ?? 'Aucun modèle ne correspond au filtre sélectionné.'}
      </p>
    )
  }

  return (
    <>
      {/* Vue tableau — écrans larges */}
      <table className="pricing-table-print hidden w-full border-collapse text-sm md:table">
        <caption className="sr-only">
          Tarifs et coût estimé par modèle, classés par {sortKey === 'cost' ? 'coût' : 'colonne sélectionnée'}
        </caption>
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800">
            {columns.map((column) => {
              const active = column.key === sortKey
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={active ? (ascending ? 'ascending' : 'descending') : 'none'}
                  className={`py-2 ${column.align === 'right' ? 'text-right' : 'text-left'}`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSort(column.key)}
                    className={`text-xs font-semibold tracking-wide uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                      active
                        ? 'text-brand-700 dark:text-brand-500'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {column.label}
                    <span aria-hidden="true"> {active ? (ascending ? '↑' : '↓') : ''}</span>
                  </button>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((breakdown) => {
            const { model } = breakdown
            const isCheapest = breakdown.totalCost === cheapestCost
            return (
              <tr
                key={model.id}
                className="border-b border-slate-100 last:border-0 hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-slate-900/40"
              >
                <td className="py-2.5 pr-4">
                  <div className="font-medium text-slate-900 dark:text-slate-50">
                    {model.name}
                    {isCheapest ? <CheapestBadge /> : null}
                    {model.tierNote ? <TierNote note={model.tierNote} /> : null}
                  </div>
                  <a
                    href={model.source}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-slate-500 underline-offset-2 hover:underline dark:text-slate-400"
                  >
                    {model.provider}
                  </a>
                  <CostBreakdownDetails breakdown={breakdown} usage={usage} currency={currency} language={language} />
                </td>
                <td className="tabular py-2.5 text-right text-slate-600 dark:text-slate-400">
                  {formatCurrency(model.inputPerMTok, currency)}
                </td>
                <td className="tabular py-2.5 text-right text-slate-600 dark:text-slate-400">
                  {formatCurrency(model.outputPerMTok, currency)}
                </td>
                <td className="tabular py-2.5 text-right text-slate-600 dark:text-slate-400">
                  {formatContextWindow(model.contextWindow)}
                </td>
                <td className="py-2.5 pl-4 text-right align-middle">
                  <div className="tabular font-semibold text-slate-900 dark:text-slate-50">
                    {formatCurrency(breakdown.totalCost, currency)}
                  </div>
                  <CostBar ratio={ceiling > 0 ? breakdown.totalCost / ceiling : 0} />
                </td>
                {tasks > 0 && (
                  <td className="tabular py-2.5 pl-4 text-right font-semibold text-slate-700 dark:text-slate-300">
                    {formatCurrency(costPerTask(breakdown.totalCost, tasks), currency)}
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>

      {/* Vue cartes — mobile. Un tableau à 5 colonnes est illisible à 360 px. */}
      <ul className="space-y-2 md:hidden">
        {sorted.map((breakdown) => {
          const { model } = breakdown
          const isCheapest = breakdown.totalCost === cheapestCost
          return (
            <li
              key={model.id}
              className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-baseline justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate font-medium text-slate-900 dark:text-slate-50">
                    {model.name}
                    {isCheapest ? <CheapestBadge /> : null}
                    {model.tierNote ? <TierNote note={model.tierNote} /> : null}
                  </div>
                  <a
                    href={model.source}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-slate-500 underline-offset-2 hover:underline dark:text-slate-400"
                  >
                    {model.provider}
                  </a>
                </div>
                <div className="tabular shrink-0 text-right font-semibold text-slate-900 dark:text-slate-50">
                  {formatCurrency(breakdown.totalCost, currency)}
                </div>
              </div>
              <CostBar ratio={ceiling > 0 ? breakdown.totalCost / ceiling : 0} />
              <dl className="tabular mt-2 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex gap-1">
                  <dt>{translate(language, 'mobileInput')}</dt>
                  <dd className="text-slate-700 dark:text-slate-300">
                    {formatCurrency(model.inputPerMTok, currency)}/M
                  </dd>
                </div>
                <div className="flex gap-1">
                  <dt>{translate(language, 'mobileOutput')}</dt>
                  <dd className="text-slate-700 dark:text-slate-300">
                    {formatCurrency(model.outputPerMTok, currency)}/M
                  </dd>
                </div>
                <div className="flex gap-1">
                  <dt>{translate(language, 'mobileContext')}</dt>
                  <dd className="text-slate-700 dark:text-slate-300">
                    {formatContextWindow(model.contextWindow)}
                  </dd>
                </div>
                {tasks > 0 && (
                  <div className="flex gap-1">
                    <dt>{translate(language, 'mobileCostPerTask')}</dt>
                    <dd className="font-semibold text-slate-700 dark:text-slate-300">
                      {formatCurrency(costPerTask(breakdown.totalCost, tasks), currency)}
                    </dd>
                  </div>
                )}
              </dl>
              <CostBreakdownDetails breakdown={breakdown} usage={usage} currency={currency} language={language} />
            </li>
          )
        })}
      </ul>
    </>
  )
}
