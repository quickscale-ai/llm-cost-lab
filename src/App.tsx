import { useEffect, useMemo, useRef, useState } from 'react'
import type { Provider } from './data/models'
import { MODELS, PROVIDERS, PRICING_VERIFIED_AT, FX_RATE_DATE, USD_TO_XOF } from './data/models'
import type { Usage, AgenticParams } from './lib/pricing'
import { rankByCost, maxTotalCost, agenticToUsage, totalCalls, computeCost, compareCosts } from './lib/pricing'
import type { Currency } from './lib/format'
import { formatDate, formatTokens } from './lib/format'
import { readStoredCurrency, storeCurrency } from './lib/currencyPreference'
import { filterModelsByName } from './lib/search'
import { buildPricingCsv, downloadCsv } from './lib/csv'
import { SUPPORTED_LANGUAGES, translate, type Language } from './lib/i18n'
import { CurrencyToggle } from './components/CurrencyToggle'
import { ProviderFilter } from './components/ProviderFilter'
import { VolumeSimulator } from './components/VolumeSimulator'
import { AgenticSimulator } from './components/AgenticSimulator'
import { PricingTable } from './components/PricingTable'
import { BestValueCard } from './components/BestValueCard'
import { ModelComparison } from './components/ModelComparison'
import { MonthlyCostChart } from './components/MonthlyCostChart'

type SimMode = 'volume' | 'agentic'

const DEFAULT_USAGE: Usage = { inputTokens: 100_000, outputTokens: 20_000 }
const DEFAULT_AGENTIC: AgenticParams = {
  tasks: 50,
  iterationsPerTask: 10,
  inputTokensPerCall: 8_000,
  outputTokensPerCall: 1_500,
}

function printDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function PricingVerificationNotice({ verifiedAt }: { verifiedAt?: string }) {
  return (
    <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
      {verifiedAt ? (
        <>
          Prix relevés le{' '}
          <strong className="font-semibold text-slate-700 dark:text-slate-300">
            {formatDate(verifiedAt)}
          </strong>
          .
        </>
      ) : (
        'Prix relevés : date non disponible.'
      )}
    </p>
  )
}

export default function App() {
  const [mode, setMode] = useState<SimMode>('volume')
  const [usage, setUsage] = useState<Usage>(DEFAULT_USAGE)
  const [agenticParams, setAgenticParams] = useState<AgenticParams>(DEFAULT_AGENTIC)
  const [currency, setCurrency] = useState<Currency>(readStoredCurrency)
  const [language, setLanguage] = useState<Language>('fr')
  const pageTitle = translate(language, 'pageTitle')
  const pageHeading = translate(language, 'pageHeading')

  useEffect(() => {
    document.title = `LLM Cost Lab — ${pageTitle} · 2026`
  }, [pageTitle])
  // Un ensemble vide signifie « aucun filtre » : tous les fournisseurs sont affichés.
  const [selectedProviders, setSelectedProviders] = useState<Set<Provider>>(new Set())
  const [modelSearch, setModelSearch] = useState('')
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [comparisonSelection, setComparisonSelection] = useState<[string, string]>(() => [
    MODELS[0]?.id ?? '',
    MODELS[1]?.id ?? '',
  ])

  const visibleModels = useMemo(() => {
    if (selectedProviders.size === 0) return MODELS
    return MODELS.filter((model) => selectedProviders.has(model.provider))
  }, [selectedProviders])
  const visibleProviderCount = new Set(visibleModels.map((model) => model.provider)).size

  const selectedComparisonModels = useMemo(() => {
    const first = visibleModels.find((model) => model.id === comparisonSelection[0]) ?? visibleModels[0]
    const second =
      visibleModels.find((model) => model.id === comparisonSelection[1] && model.id !== first?.id) ??
      visibleModels.find((model) => model.id !== first?.id)
    return [first, second] as const
  }, [visibleModels, comparisonSelection])

  const activeUsage = mode === 'agentic' ? agenticToUsage(agenticParams) : usage
  const breakdowns = useMemo(() => rankByCost(visibleModels, activeUsage), [visibleModels, activeUsage])
  const searchedModels = useMemo(
    () => filterModelsByName(visibleModels, modelSearch),
    [visibleModels, modelSearch],
  )
  const searchedModelIds = useMemo(() => new Set(searchedModels.map((model) => model.id)), [searchedModels])
  const displayedBreakdowns = useMemo(
    () => breakdowns.filter((breakdown) => searchedModelIds.has(breakdown.model.id)),
    [breakdowns, searchedModelIds],
  )
  const comparisonCosts = useMemo(() => {
    const [firstModel, secondModel] = selectedComparisonModels
    if (!firstModel || !secondModel) return { first: undefined, second: undefined, comparison: undefined }
    const first = computeCost(firstModel, activeUsage)
    const second = computeCost(secondModel, activeUsage)
    return { first, second, comparison: compareCosts(first.totalCost, second.totalCost) }
  }, [selectedComparisonModels, activeUsage])

  function toggleProvider(provider: Provider) {
    setSelectedProviders((previous) => {
      const next = new Set(previous)
      if (next.has(provider)) next.delete(provider)
      else next.add(provider)
      return next
    })
  }

  function resetFilters() {
    setSelectedProviders(new Set())
    setModelSearch('')
  }

  function changeCurrency(nextCurrency: Currency) {
    setCurrency(nextCurrency)
    storeCurrency(nextCurrency)
  }

  function exportPdf() {
    const date = printDate(new Date())
    document.title = `Comparatif de modèles - ${date}`
    window.print()
  }

  function exportCsv() {
    const csv = buildPricingCsv(displayedBreakdowns, currency, mode === 'agentic' ? agenticParams.tasks : undefined)
    downloadCsv(csv)
  }

  const tabs: { key: SimMode; label: string }[] = [
    { key: 'volume', label: 'Volume' },
    { key: 'agentic', label: 'Estimation agentic' },
  ]

  return (
    <div
      id="page-top"
      className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100"
    >
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <header>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-brand-600 uppercase dark:text-brand-500">
                Quickscale AI
              </p>
              <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
                {language === 'fr' ? `${pageHeading} €` : pageHeading}
              </h1>
            </div>
            <div
              role="group"
              aria-label="Langue"
              className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
            >
              {SUPPORTED_LANGUAGES.map((option) => {
                const selected = option === language
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setLanguage(option)}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                      selected
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {option.toUpperCase()}
                  </button>
                )
              })}
            </div>
          </div>
          <p className="mt-2 max-w-2xl text-sm font-medium text-slate-700 dark:text-slate-300">
            {visibleProviderCount} fournisseur{visibleProviderCount === 1 ? '' : 's'} comparé{visibleProviderCount === 1 ? '' : 's'}
          </p>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            {visibleModels.length} {visibleModels.length === 1 ? 'modèle comparé' : 'modèles comparés'}. Comparez le tarif des principaux modèles de langage et estimez ce que coûterait
            réellement votre usage. Tarifs publics, saisis à la main et datés.
          </p>
        </header>

        <section
          aria-labelledby="simulator-heading"
          className="mt-8 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 id="simulator-heading" className="text-base font-semibold">
                1. Configurez votre simulation
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Choisissez le volume à estimer, puis les modèles à comparer et les résultats à consulter.
              </p>
              {mode === 'volume' && (
                <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                  Soit{' '}
                  <span className="tabular font-medium text-slate-700 dark:text-slate-300">
                    {formatTokens(activeUsage.inputTokens + activeUsage.outputTokens)}
                  </span>{' '}
                  tokens au total.
                </p>
              )}
              {mode === 'agentic' && (
                <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                  Soit{' '}
                  <span className="tabular font-semibold text-slate-900 dark:text-slate-100">
                    {formatTokens(totalCalls(agenticParams))} appel{totalCalls(agenticParams) > 1 ? 's' : ''} au total
                  </span>
                  .
                </p>
              )}
            </div>
            <CurrencyToggle value={currency} onChange={changeCurrency} />
          </div>

          {/* Onglets */}
          <div
            role="tablist"
            aria-label="Mode de simulation"
            className="mt-4 flex gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800"
          >
            {tabs.map((tab) => (
              <button
                key={tab.key}
                role="tab"
                type="button"
                aria-selected={mode === tab.key}
                onClick={() => setMode(tab.key)}
                className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                  mode === tab.key
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="mt-5">
            {mode === 'volume' ? (
              <VolumeSimulator usage={usage} onChange={setUsage} />
            ) : (
              <AgenticSimulator params={agenticParams} onChange={setAgenticParams} />
            )}
          </div>

          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex flex-wrap items-end gap-3">
              <ProviderFilter
                providers={PROVIDERS}
                selected={selectedProviders}
                onToggle={toggleProvider}
                onReset={() => setSelectedProviders(new Set())}
              />
              {(selectedProviders.size > 0 || modelSearch.trim() !== '') && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-500 dark:hover:text-slate-100"
                >
                  Réinitialiser les filtres
                </button>
              )}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="monthly-cost-chart-heading"
          className="mt-8 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 id="monthly-cost-chart-heading" className="text-base font-semibold">
            Coût mensuel par modèle
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Comparez le coût estimé de chaque modèle affiché pour l&apos;usage simulé.
          </p>
          <MonthlyCostChart breakdowns={displayedBreakdowns} currency={currency} />
        </section>

        <div className="mt-8">
          <ModelComparison
            models={visibleModels}
            firstModelId={selectedComparisonModels[0]?.id}
            secondModelId={selectedComparisonModels[1]?.id}
            onFirstModelChange={(id) => setComparisonSelection(([_, second]) => [id, second])}
            onSecondModelChange={(id) => setComparisonSelection(([first]) => [first, id])}
            firstCost={comparisonCosts.first}
            secondCost={comparisonCosts.second}
            comparison={comparisonCosts.comparison}
            currency={currency}
          />
        </div>

        <section aria-labelledby="results-heading" className="mt-8">
          <h2 id="results-heading" className="text-base font-semibold">
            3. Consultez les résultats
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Retrouvez ici la recommandation et les coûts estimés pour les modèles actuellement filtrés.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <label htmlFor="model-search" className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Rechercher un modèle
            </label>
            <div className="relative w-full sm:max-w-sm">
              <input
                ref={searchInputRef}
                id="model-search"
                type="text"
                inputMode="search"
                value={modelSearch}
                onChange={(event) => setModelSearch(event.target.value)}
                placeholder="Ex. Mistral Large"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 pr-12 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-brand-500 dark:focus:ring-slate-700"
              />
              {modelSearch !== '' && (
                <button
                  type="button"
                  onClick={() => {
                    setModelSearch('')
                    searchInputRef.current?.focus()
                  }}
                  aria-label="Effacer la recherche"
                  className="absolute inset-y-0 right-0 flex min-h-11 min-w-11 items-center justify-center text-slate-500 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-600 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  ×
                </button>
              )}
            </div>
          </div>
          <p
            aria-live="polite"
            className="mt-3 text-sm text-slate-500 dark:text-slate-400"
          >
            {displayedBreakdowns.length}{' '}
            {displayedBreakdowns.length === 1 ? 'modèle affiché' : 'modèles affichés'} sur {visibleModels.length}
          </p>
          <div
            role="group"
            aria-label="Exporter le comparatif"
            className="mt-4 flex flex-wrap gap-2"
          >
            <button
              type="button"
              onClick={exportPdf}
              className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400 dark:focus-visible:outline-brand-500"
            >
              Exporter en PDF
            </button>
            <button
              type="button"
              onClick={exportCsv}
              title="Télécharger le tableau au format CSV"
              className="rounded-lg border border-brand-600 px-3 py-2 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:border-brand-500 dark:text-brand-400 dark:hover:bg-slate-800 dark:focus-visible:outline-brand-500"
            >
              Exporter en CSV
            </button>
          </div>
          {displayedBreakdowns.length > 0 && (
            <div className="mt-4">
              <BestValueCard breakdowns={displayedBreakdowns} currency={currency} />
            </div>
          )}
          <div className="mt-4">
            <PricingTable
              usage={activeUsage}
              breakdowns={displayedBreakdowns}
              barCeiling={maxTotalCost(breakdowns)}
              currency={currency}
              tasksCount={mode === 'agentic' ? agenticParams.tasks : undefined}
              language={language}
              emptyMessage={
                modelSearch.trim() !== ''
                  ? `Aucun modèle ne correspond à « ${modelSearch.trim()} ».`
                  : 'Aucun modèle ne correspond au filtre fournisseur sélectionné.'
              }
            />
            <p className="mt-3">
              <a
                href="#page-top"
                className="font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-500"
              >
                Haut de page
              </a>
            </p>
          </div>
          <PricingVerificationNotice verifiedAt={PRICING_VERIFIED_AT} />
        </section>

        <footer className="mt-12 border-t border-slate-200 pt-6 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <p className="mt-3 text-slate-500 dark:text-slate-400">© 2026 LLM Cost Lab, par Quickscale</p>
          <p className="mt-3">
            Tarifs publics vérifiés le{' '}
            <strong className="font-semibold text-slate-700 dark:text-slate-300">
              {formatDate(PRICING_VERIFIED_AT)}
            </strong>
            . Chaque nom de fournisseur renvoie vers sa page tarifaire officielle. Ces chiffres ne
            sont pas récupérés en temps réel : vérifiez-les avant toute décision d'achat.
          </p>
          <p className="mt-2">
            Conversion en francs CFA au taux de{' '}
            <span className="tabular">{USD_TO_XOF.toLocaleString('fr-FR')}</span> XOF pour 1 USD,
            relevé le {formatDate(FX_RATE_DATE)}. Conversion en euros déduite de la parité fixe
            1 EUR = 655,957 XOF (franc CFA arrimé à l&apos;euro).
          </p>
          <p className="mt-3">
            <a
              href="https://github.com/quickscale-ai/llm-cost-lab"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-500"
            >
              GitHub
            </a>
          </p>
        </footer>
      </div>
    </div>
  )
}
