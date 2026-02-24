"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { ArrowDownUp, BarChart3, Building2, CheckCircle2, LayoutDashboard, List, Search, Settings, Users } from "lucide-react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { createClient } from "@/lib/client"

type DealStatus = "open" | "won" | "lost"
type ViewMode = "pipeline" | "table"
type SortValue = "amount_desc" | "amount_asc" | "close_date_asc" | "close_date_desc"

type Deal = {
  id: string
  title: string
  deal_type: string
  description: string
  amount: number
  stage: string
  stage_sort_order: number | null
  status: DealStatus
  expected_close_date: string
  owner_name: string
  company_name: string
  primary_contact_name: string
}

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Deals", href: "/deals", icon: BarChart3 },
  { label: "Tasks", href: "/tasks", icon: CheckCircle2 },
  { label: "Contacts", href: "/contacts", icon: Users },
  { label: "Companies", href: "/companies", icon: Building2 },
  { label: "Settings", href: "/settings", icon: Settings },
] as const

const ALL_STAGE = "All stages"
const ALL_STATUS = "all"
const ALL_OWNER = "All owners"
const ALL_DEAL_TYPE = "All deal types"
type DealRow = {
  id: string
  title: string
  deal_type: Deal["deal_type"]
  description: string | null
  amount: number | string
  status: DealStatus
  expected_close_date: string | null
  company_id: string
  contact_id: string
  stage_id: string
  owner_user_id: string
}

const EMPTY_DEALS: Deal[] = []

const moneyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
})

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
})

function formatDate(value: string) {
  return dateFormatter.format(new Date(value + "T00:00:00"))
}

function statusBadgeClasses(status: DealStatus) {
  if (status === "won") return "bg-emerald-100 text-emerald-700"
  if (status === "lost") return "bg-rose-100 text-rose-700"
  return "bg-blue-100 text-blue-700"
}

export default function DealsPage() {
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])
  const [deals, setDeals] = useState<Deal[]>(EMPTY_DEALS)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [viewMode, setViewMode] = useState<ViewMode>("pipeline")
  const [searchValue, setSearchValue] = useState("")
  const [stageFilter, setStageFilter] = useState<string>(ALL_STAGE)
  const [statusFilter, setStatusFilter] = useState<string>(ALL_STATUS)
  const [ownerFilter, setOwnerFilter] = useState<string>(ALL_OWNER)
  const [dealTypeFilter, setDealTypeFilter] = useState<string>(ALL_DEAL_TYPE)
  const [sortValue, setSortValue] = useState<SortValue>("amount_desc")

  useEffect(() => {
    let mounted = true

    async function loadDeals() {
      setIsLoading(true)
      setLoadError(null)

      const { data, error } = await supabase
        .from("deals")
        .select(`
          id,
          title,
          deal_type,
          description,
          amount,
          status,
          expected_close_date,
          company_id,
          contact_id,
          stage_id,
          owner_user_id
        `)
        .order("created_at", { ascending: false })

      if (error) {
        console.error("Failed to load deals", error)
        if (mounted) {
          setDeals(EMPTY_DEALS)
          setLoadError(error.message)
          setIsLoading(false)
        }
        return
      }

      if (!mounted) return

      const rows = (data ?? []) as DealRow[]

      const companyIds = Array.from(new Set(rows.map((row) => row.company_id)))
      const contactIds = Array.from(new Set(rows.map((row) => row.contact_id)))
      const stageIds = Array.from(new Set(rows.map((row) => row.stage_id)))

      const [companiesResult, contactsResult, stagesResult] = await Promise.all([
        companyIds.length
          ? supabase.from("companies").select("id, name").in("id", companyIds)
          : Promise.resolve({ data: [], error: null }),
        contactIds.length
          ? supabase.from("contacts").select("id, name").in("id", contactIds)
          : Promise.resolve({ data: [], error: null }),
        stageIds.length
          ? supabase.from("pipeline_stages").select("id, name, sort_order").in("id", stageIds)
          : Promise.resolve({ data: [], error: null }),
      ])

      if (!mounted) return

      if (companiesResult.error) console.error("Failed to load companies for deals", companiesResult.error)
      if (contactsResult.error) console.error("Failed to load contacts for deals", contactsResult.error)
      if (stagesResult.error) console.error("Failed to load stages for deals", stagesResult.error)

      const companiesById = new Map((companiesResult.data ?? []).map((company) => [company.id, company.name]))
      const contactsById = new Map((contactsResult.data ?? []).map((contact) => [contact.id, contact.name]))
      const stagesById = new Map((stagesResult.data ?? []).map((stage) => [stage.id, { name: stage.name, sort_order: stage.sort_order }]))

      const mapped = rows.map((row) => ({
        id: row.id,
        title: row.title,
        deal_type: row.deal_type,
        description: row.description ?? "",
        amount: typeof row.amount === "number" ? row.amount : Number(row.amount ?? 0),
        stage: stagesById.get(row.stage_id)?.name ?? "Unknown stage",
        stage_sort_order: stagesById.get(row.stage_id)?.sort_order ?? null,
        status: row.status,
        expected_close_date: row.expected_close_date ?? new Date().toISOString().slice(0, 10),
        owner_name: row.owner_user_id.slice(0, 8),
        company_name: companiesById.get(row.company_id) ?? "Unknown company",
        primary_contact_name: contactsById.get(row.contact_id) ?? "Unknown contact",
      }))

      setDeals(mapped)
      setIsLoading(false)
    }

    void loadDeals()

    return () => {
      mounted = false
    }
  }, [supabase])

  const owners = useMemo(() => {
    const uniqueOwners = Array.from(new Set(deals.map((deal) => deal.owner_name))).sort((a, b) => a.localeCompare(b))
    return [ALL_OWNER, ...uniqueOwners]
  }, [deals])

  const dealTypes = useMemo(() => {
    const uniqueTypes = Array.from(new Set(deals.map((deal) => deal.deal_type))).sort((a, b) => a.localeCompare(b))
    return [ALL_DEAL_TYPE, ...uniqueTypes]
  }, [deals])

  const stages = useMemo(() => {
    const stageSortOrder = new Map<string, number>()
    for (const deal of deals) {
      const previous = stageSortOrder.get(deal.stage)
      if (typeof deal.stage_sort_order === "number" && (previous === undefined || deal.stage_sort_order < previous)) {
        stageSortOrder.set(deal.stage, deal.stage_sort_order)
      }
    }

    return Array.from(new Set(deals.map((deal) => deal.stage))).sort((a, b) => {
      const aSort = stageSortOrder.get(a) ?? Number.MAX_SAFE_INTEGER
      const bSort = stageSortOrder.get(b) ?? Number.MAX_SAFE_INTEGER
      if (aSort !== bSort) return aSort - bSort
      return a.localeCompare(b)
    })
  }, [deals])

  const filteredDeals = useMemo(() => {
    const normalizedSearch = searchValue.trim().toLowerCase()

    const base = deals.filter((deal) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        deal.title.toLowerCase().includes(normalizedSearch) ||
        deal.company_name.toLowerCase().includes(normalizedSearch) ||
        deal.primary_contact_name.toLowerCase().includes(normalizedSearch)

      const matchesStage = stageFilter === ALL_STAGE || deal.stage === stageFilter
      const matchesStatus = statusFilter === ALL_STATUS || deal.status === statusFilter
      const matchesOwner = ownerFilter === ALL_OWNER || deal.owner_name === ownerFilter
      const matchesDealType = dealTypeFilter === ALL_DEAL_TYPE || deal.deal_type === dealTypeFilter

      return matchesSearch && matchesStage && matchesStatus && matchesOwner && matchesDealType
    })

    return [...base].sort((a, b) => {
      if (sortValue === "amount_asc") return a.amount - b.amount
      if (sortValue === "amount_desc") return b.amount - a.amount
      if (sortValue === "close_date_asc") return a.expected_close_date.localeCompare(b.expected_close_date)
      return b.expected_close_date.localeCompare(a.expected_close_date)
    })
  }, [dealTypeFilter, deals, ownerFilter, searchValue, sortValue, stageFilter, statusFilter])

  const dealsByStage = useMemo(() => {
    return stages.map((stage) => ({
      stage,
      deals: filteredDeals.filter((deal) => deal.stage === stage),
    }))
  }, [filteredDeals, stages])

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
        <aside className="border-b border-slate-200 bg-white lg:min-h-screen lg:w-64 lg:border-b-0 lg:border-r">
          <div className="border-b border-slate-200 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">GentleLedger CRM</p>
            <h1 className="mt-1 text-lg font-semibold text-slate-900">Workspace</h1>
          </div>

          <nav aria-label="Primary" className="flex gap-2 overflow-x-auto px-3 py-3 lg:flex-col lg:overflow-visible">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = item.href === "/deals"
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={[
                    "inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition",
                    active ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100",
                  ].join(" ")}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </aside>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <header className="mb-6 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-2xl font-semibold text-slate-900">Deals</h2>
                <p className="text-sm text-slate-600">Manage opportunities with search, filters, sorting, and stage visibility.</p>
              </div>

              <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 p-1" role="tablist" aria-label="Deal view mode">
                <Button type="button" size="sm" variant={viewMode === "pipeline" ? "default" : "ghost"} aria-pressed={viewMode === "pipeline"} onClick={() => setViewMode("pipeline")}>
                  <BarChart3 className="size-4" aria-hidden="true" />
                  Pipeline
                </Button>
                <Button type="button" size="sm" variant={viewMode === "table" ? "default" : "ghost"} aria-pressed={viewMode === "table"} onClick={() => setViewMode("table")}>
                  <List className="size-4" aria-hidden="true" />
                  Table
                </Button>
              </div>
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-6">
              <label className="xl:col-span-2">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Search</span>
                <div className="flex items-center rounded-md border border-slate-200 bg-white px-3">
                  <Search className="size-4 text-slate-500" aria-hidden="true" />
                  <input
                    type="search"
                    value={searchValue}
                    onChange={(event) => setSearchValue(event.target.value)}
                    placeholder="Title, company, contact"
                    className="h-10 w-full bg-transparent px-2 text-sm outline-none"
                    aria-label="Search deals by title, company, or contact"
                  />
                </div>
              </label>

              <label>
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Stage</span>
                <select value={stageFilter} onChange={(event) => setStageFilter(event.target.value)} className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none">
                  <option value={ALL_STAGE}>{ALL_STAGE}</option>
                  {stages.map((stage) => (
                    <option key={stage} value={stage}>
                      {stage}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Status</span>
                <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none">
                  <option value="all">All statuses</option>
                  <option value="open">Open</option>
                  <option value="won">Won</option>
                  <option value="lost">Lost</option>
                </select>
              </label>

              <label>
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Owner</span>
                <select value={ownerFilter} onChange={(event) => setOwnerFilter(event.target.value)} className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none">
                  {owners.map((owner) => (
                    <option key={owner} value={owner}>
                      {owner}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Deal type</span>
                <select value={dealTypeFilter} onChange={(event) => setDealTypeFilter(event.target.value)} className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none">
                  {dealTypes.map((dealType) => (
                    <option key={dealType} value={dealType}>
                      {dealType}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <label htmlFor="deals-sort" className="inline-flex items-center gap-2 text-sm text-slate-700">
                <ArrowDownUp className="size-4" aria-hidden="true" />
                Sort by
              </label>
              <select id="deals-sort" value={sortValue} onChange={(event) => setSortValue(event.target.value as SortValue)} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none">
                <option value="amount_desc">Amount: High to low</option>
                <option value="amount_asc">Amount: Low to high</option>
                <option value="close_date_asc">Close date: Earliest first</option>
                <option value="close_date_desc">Close date: Latest first</option>
              </select>
            </div>
          </header>

          {isLoading ? (
            <Card>
              <CardContent className="py-10 text-center">
                <p className="text-lg font-semibold text-slate-900">Loading deals...</p>
              </CardContent>
            </Card>
          ) : loadError ? (
            <Card>
              <CardContent className="py-10 text-center">
                <p className="text-lg font-semibold text-slate-900">Could not load deals</p>
                <p className="mt-1 text-sm text-slate-600">{loadError}</p>
              </CardContent>
            </Card>
          ) : filteredDeals.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center">
                <p className="text-lg font-semibold text-slate-900">No deals found</p>
                <p className="mt-1 text-sm text-slate-600">Try adjusting search terms or filters.</p>
              </CardContent>
            </Card>
          ) : viewMode === "pipeline" ? (
            <section aria-label="Pipeline view" className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
              {dealsByStage.map((column) => (
                <Card key={column.stage} className="h-fit">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base">{column.stage}</CardTitle>
                      <span className="inline-flex min-w-8 items-center justify-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {column.deals.length}
                      </span>
                    </div>
                    <CardDescription>Grouped by current stage</CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-2">
                    {column.deals.length === 0 ? (
                      <p className="rounded-md border border-dashed border-slate-300 px-3 py-4 text-sm text-slate-500">No deals in this stage</p>
                    ) : (
                      column.deals.map((deal) => (
                        <Link key={deal.id} href={`/deals/${deal.id}`} className="block rounded-lg border border-slate-200 p-3 transition hover:border-slate-300 hover:bg-slate-50">
                          <p className="font-semibold text-slate-900">{deal.title}</p>
                          <p className="mt-0.5 text-sm text-slate-600">{deal.company_name}</p>
                          <p className="mt-2 text-sm font-medium text-slate-900">{moneyFormatter.format(deal.amount)}</p>
                          <p className="text-xs text-slate-600">Close: {formatDate(deal.expected_close_date)}</p>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-600">Owner: {deal.owner_name}</span>
                            <span className={["rounded-full px-2 py-0.5 text-xs font-semibold uppercase", statusBadgeClasses(deal.status)].join(" ")}>{deal.status}</span>
                          </div>
                        </Link>
                      ))
                    )}
                  </CardContent>
                </Card>
              ))}
            </section>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Deals Table</CardTitle>
                <CardDescription>Click any row to open the deal details route.</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="min-w-full border-collapse text-sm">
                    <thead className="bg-slate-100 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Title</th>
                        <th className="px-4 py-3">Company</th>
                        <th className="px-4 py-3">Contact</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Stage</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Amount</th>
                        <th className="px-4 py-3">Close Date</th>
                        <th className="px-4 py-3">Owner</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDeals.map((deal) => (
                        <tr
                          key={deal.id}
                          className="cursor-pointer border-t border-slate-200 text-slate-800 hover:bg-slate-50"
                          role="link"
                          tabIndex={0}
                          onClick={() => router.push(`/deals/${deal.id}`)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault()
                              router.push(`/deals/${deal.id}`)
                            }
                          }}
                        >
                          <td className="px-4 py-3 font-medium">{deal.title}</td>
                          <td className="px-4 py-3">{deal.company_name}</td>
                          <td className="px-4 py-3">{deal.primary_contact_name}</td>
                          <td className="px-4 py-3">{deal.deal_type}</td>
                          <td className="px-4 py-3">{deal.stage}</td>
                          <td className="px-4 py-3">
                            <span className={["rounded-full px-2 py-0.5 text-xs font-semibold uppercase", statusBadgeClasses(deal.status)].join(" ")}>{deal.status}</span>
                          </td>
                          <td className="px-4 py-3">{moneyFormatter.format(deal.amount)}</td>
                          <td className="px-4 py-3">{formatDate(deal.expected_close_date)}</td>
                          <td className="px-4 py-3">{deal.owner_name}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </main>
      </div>
    </div>
  )
}
