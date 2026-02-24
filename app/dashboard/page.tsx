"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { BarChart3, Building2, CheckCircle2, CircleDashed, Clock3, Filter, LayoutDashboard, Settings, Users } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { createClient } from "@/lib/client"

type DealStatus = "open" | "won" | "lost"

type Deal = {
  id: string
  title: string
  amount: number
  stage: "New" | "Contacted" | "Meeting Scheduled" | "Proposal Sent" | "Negotiation" | "Won" | "Lost"
  status: DealStatus
  expected_close_date: string
  owner_name: string
}

type Task = {
  id: string
  title: string
  due_date: string
  status: "pending" | "completed"
  priority: "low" | "medium" | "high"
  owner_name: string
  deal_title: string
  company_name: string
}

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Deals", href: "/deals", icon: BarChart3 },
  { label: "Tasks", href: "/tasks", icon: CheckCircle2 },
  { label: "Contacts", href: "/contacts", icon: Users },
  { label: "Companies", href: "/companies", icon: Building2 },
  { label: "Settings", href: "/settings", icon: Settings },
] as const

const ALL_OWNERS = "All owners"
const STAGES = ["New", "Contacted", "Meeting Scheduled", "Proposal Sent", "Negotiation", "Won", "Lost"] as const

type DealRow = {
  id: string
  title: string
  amount: number | string
  status: DealStatus
  expected_close_date: string | null
  owner_user_id: string
  pipeline_stages: { name: Deal["stage"] | null } | null
}

type TaskRow = {
  id: string
  title: string
  due_date: string
  status: Task["status"]
  priority: Task["priority"]
  owner_user_id: string
  deals: {
    title: string | null
    companies: { name: string | null } | null
  } | null
}

const EMPTY_DEALS: Deal[] = []
const EMPTY_TASKS: Task[] = []

const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
const currencyFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })

function formatDate(value: string) {
  return dateFormatter.format(new Date(value + "T00:00:00"))
}

function priorityChipClasses(priority: Task["priority"]) {
  if (priority === "high") return "bg-red-100 text-red-700"
  if (priority === "medium") return "bg-amber-100 text-amber-800"
  return "bg-slate-100 text-slate-700"
}

export default function DashboardPage() {
  const supabase = useMemo(() => createClient(), [])
  const [ownerFilter, setOwnerFilter] = useState<string>(ALL_OWNERS)
  const [openOnly, setOpenOnly] = useState(false)
  const [deals, setDeals] = useState<Deal[]>(EMPTY_DEALS)
  const [tasks, setTasks] = useState<Task[]>(EMPTY_TASKS)

  useEffect(() => {
    let mounted = true

    async function loadData() {
      const [dealsResult, tasksResult] = await Promise.all([
        supabase
          .from("deals")
          .select(`
            id,
            title,
            amount,
            status,
            expected_close_date,
            owner_user_id,
            pipeline_stages(name)
          `)
          .order("created_at", { ascending: false }),
        supabase
          .from("tasks")
          .select(`
            id,
            title,
            due_date,
            status,
            priority,
            owner_user_id,
            deals(
              title,
              companies(name)
            )
          `)
          .order("due_date", { ascending: true }),
      ])

      if (!mounted) return

      if (dealsResult.error) {
        console.error("Failed to load dashboard deals", dealsResult.error)
        setDeals(EMPTY_DEALS)
      } else {
        const mappedDeals = ((dealsResult.data ?? []) as DealRow[]).map((row) => ({
          id: row.id,
          title: row.title,
          amount: typeof row.amount === "number" ? row.amount : Number(row.amount ?? 0),
          stage: row.pipeline_stages?.name ?? "New",
          status: row.status,
          expected_close_date: row.expected_close_date ?? new Date().toISOString().slice(0, 10),
          owner_name: row.owner_user_id.slice(0, 8),
        }))
        setDeals(mappedDeals)
      }

      if (tasksResult.error) {
        console.error("Failed to load dashboard tasks", tasksResult.error)
        setTasks(EMPTY_TASKS)
      } else {
        const mappedTasks = ((tasksResult.data ?? []) as TaskRow[]).map((row) => ({
          id: row.id,
          title: row.title,
          due_date: row.due_date.slice(0, 10),
          status: row.status,
          priority: row.priority,
          owner_name: row.owner_user_id.slice(0, 8),
          deal_title: row.deals?.title ?? "Untitled deal",
          company_name: row.deals?.companies?.name ?? "Unknown company",
        }))
        setTasks(mappedTasks)
      }
    }

    void loadData()

    return () => {
      mounted = false
    }
  }, [supabase])

  const today = useMemo(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate())
  }, [])
  const todayKey = useMemo(() => {
    const year = today.getFullYear()
    const month = String(today.getMonth() + 1).padStart(2, "0")
    const day = String(today.getDate()).padStart(2, "0")
    return `${year}-${month}-${day}`
  }, [today])

  const owners = useMemo(() => {
    const unique = new Set<string>([...deals.map((deal) => deal.owner_name), ...tasks.map((task) => task.owner_name)])
    return [ALL_OWNERS, ...Array.from(unique).sort((a, b) => a.localeCompare(b))]
  }, [deals, tasks])

  const filteredDeals = useMemo(() => {
    return deals.filter((deal) => {
      const ownerMatch = ownerFilter === ALL_OWNERS || deal.owner_name === ownerFilter
      const statusMatch = !openOnly || deal.status === "open"
      return ownerMatch && statusMatch
    })
  }, [deals, ownerFilter, openOnly])

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => ownerFilter === ALL_OWNERS || task.owner_name === ownerFilter)
  }, [tasks, ownerFilter])

  const currentMonth = today.getMonth()
  const currentYear = today.getFullYear()

  const openDeals = filteredDeals.filter((deal) => deal.status === "open")
  const wonThisMonth = filteredDeals.filter((deal) => {
    const closeDate = new Date(deal.expected_close_date + "T00:00:00")
    return deal.status === "won" && closeDate.getMonth() === currentMonth && closeDate.getFullYear() === currentYear
  })
  const lostThisMonth = filteredDeals.filter((deal) => {
    const closeDate = new Date(deal.expected_close_date + "T00:00:00")
    return deal.status === "lost" && closeDate.getMonth() === currentMonth && closeDate.getFullYear() === currentYear
  })

  const totalPipelineValue = openDeals.reduce((sum, deal) => sum + deal.amount, 0)

  const pendingTasks = filteredTasks.filter((task) => task.status === "pending")

  const overdueTasks = pendingTasks
    .filter((task) => new Date(task.due_date + "T00:00:00") < today)
    .sort((a, b) => a.due_date.localeCompare(b.due_date))

  const dueTodayTasks = pendingTasks
    .filter((task) => task.due_date === todayKey)
    .sort((a, b) => a.title.localeCompare(b.title))

  const upcomingTasks = pendingTasks
    .filter((task) => new Date(task.due_date + "T00:00:00") > today)
    .sort((a, b) => a.due_date.localeCompare(b.due_date))

  const nextUpcomingTask = upcomingTasks.length > 0 ? upcomingTasks[0] : null

  const pipelineStageCounts = STAGES.map((stage) => ({
    stage,
    count: filteredDeals.filter((deal) => deal.stage === stage).length,
  }))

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
              const active = item.href === "/dashboard"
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
          <header className="mb-6 flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <h2 className="text-2xl font-semibold text-slate-900">Dashboard</h2>
              <p className="text-sm text-slate-600">Overview of pipeline health and execution for your sales team.</p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                <Filter className="size-4" aria-hidden="true" />
                <label htmlFor="owner-filter" className="sr-only">
                  Filter by owner
                </label>
                <select
                  id="owner-filter"
                  className="bg-transparent font-medium outline-none"
                  value={ownerFilter}
                  onChange={(event) => setOwnerFilter(event.target.value)}
                >
                  {owners.map((owner) => (
                    <option key={owner} value={owner}>
                      {owner}
                    </option>
                  ))}
                </select>
              </div>

              <Button
                type="button"
                variant={openOnly ? "default" : "outline"}
                onClick={() => setOpenOnly((previous) => !previous)}
                aria-pressed={openOnly}
              >
                {openOnly ? "Showing open deals" : "Showing all deals"}
              </Button>
            </div>
          </header>

          <section aria-label="KPI summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Pipeline Value</CardDescription>
                <CardTitle className="text-2xl">{currencyFormatter.format(totalPipelineValue)}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-slate-600">Sum of open deals from filtered results.</CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Active Deals Count</CardDescription>
                <CardTitle className="text-2xl">{openDeals.length}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-slate-600">Deals currently in open status.</CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Won This Month</CardDescription>
                <CardTitle className="text-2xl">
                  {wonThisMonth.length} <span className="text-base font-medium text-slate-500">({currencyFormatter.format(wonThisMonth.reduce((sum, deal) => sum + deal.amount, 0))})</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-slate-600">Closed won during the current month.</CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Lost This Month</CardDescription>
                <CardTitle className="text-2xl">
                  {lostThisMonth.length} <span className="text-base font-medium text-slate-500">({currencyFormatter.format(lostThisMonth.reduce((sum, deal) => sum + deal.amount, 0))})</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-slate-600">Closed lost during the current month.</CardContent>
            </Card>
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
            <Card>
              <CardHeader className="flex items-start justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <CardTitle className="text-lg">Tasks Overview</CardTitle>
                  <CardDescription>Pending tasks grouped by urgency.</CardDescription>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link href="/tasks">View all tasks</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-5">
                <section aria-labelledby="overdue-heading">
                  <h3 id="overdue-heading" className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Clock3 className="size-4 text-red-600" aria-hidden="true" />
                    Overdue
                  </h3>
                  {overdueTasks.length === 0 ? (
                    <p className="rounded-md border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-500">No overdue tasks</p>
                  ) : (
                    <ul className="space-y-2">
                      {overdueTasks.slice(0, 3).map((task) => (
                        <li key={task.id} className="rounded-md border border-slate-200 px-3 py-2">
                          <p className="font-medium text-slate-900">{task.title}</p>
                          <p className="text-xs text-slate-600">
                            {task.owner_name} | {task.deal_title} | Due {formatDate(task.due_date)}
                          </p>
                          <span className={["mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize", priorityChipClasses(task.priority)].join(" ")}>
                            {task.priority}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section aria-labelledby="today-heading">
                  <h3 id="today-heading" className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <CircleDashed className="size-4 text-slate-600" aria-hidden="true" />
                    Due today
                  </h3>
                  {dueTodayTasks.length === 0 ? (
                    <p className="rounded-md border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-500">No tasks due today</p>
                  ) : (
                    <ul className="space-y-2">
                      {dueTodayTasks.slice(0, 3).map((task) => (
                        <li key={task.id} className="rounded-md border border-slate-200 px-3 py-2">
                          <p className="font-medium text-slate-900">{task.title}</p>
                          <p className="text-xs text-slate-600">
                            {task.owner_name} | {task.company_name} | Due {formatDate(task.due_date)}
                          </p>
                          <span className={["mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize", priorityChipClasses(task.priority)].join(" ")}>
                            {task.priority}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section aria-labelledby="next-heading">
                  <h3 id="next-heading" className="mb-2 text-sm font-semibold text-slate-900">Next upcoming task</h3>
                  {nextUpcomingTask ? (
                    <div className="rounded-md border border-slate-200 px-3 py-2">
                      <p className="font-medium text-slate-900">{nextUpcomingTask.title}</p>
                      <p className="text-xs text-slate-600">
                        {nextUpcomingTask.owner_name} | {nextUpcomingTask.company_name} | Due {formatDate(nextUpcomingTask.due_date)}
                      </p>
                      <span className={["mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize", priorityChipClasses(nextUpcomingTask.priority)].join(" ")}>
                        {nextUpcomingTask.priority}
                      </span>
                    </div>
                  ) : (
                    <p className="rounded-md border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-500">No upcoming pending task</p>
                  )}
                </section>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Pipeline Overview</CardTitle>
                <CardDescription>Deal count by stage from current filters.</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {pipelineStageCounts.map((stageRow) => (
                    <li key={stageRow.stage} className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-md border border-slate-200 px-3 py-2">
                      <span className="text-sm font-medium text-slate-800">{stageRow.stage}</span>
                      <span className="inline-flex min-w-8 items-center justify-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {stageRow.count}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </section>
        </main>
      </div>
    </div>
  )
}
