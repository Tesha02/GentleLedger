"use client"

import Link from "next/link"
import { FormEvent, useEffect, useMemo, useRef, useState } from "react"
import { useParams } from "next/navigation"
import { ArrowLeft, Building2, CalendarClock, CheckCircle2, CircleUserRound, LayoutDashboard, Plus, Settings, Users } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createClient } from "@/lib/client"

type DealStatus = "open" | "won" | "lost"
type TaskStatus = "pending" | "completed"
type TaskPriority = "low" | "medium" | "high"

type Deal = {
  id: string
  title: string
  deal_type: "New Business" | "Renewal" | "Upsell" | "Cross-sell"
  description: string
  amount: number
  stage: "New" | "Contacted" | "Meeting Scheduled" | "Proposal Sent" | "Negotiation" | "Won" | "Lost"
  status: DealStatus
  expected_close_date: string
  owner_name: string
  company_name: string
  primary_contact_name: string
}

type Task = {
  id: string
  deal_id: string
  title: string
  description: string
  due_date: string
  status: TaskStatus
  priority: TaskPriority
  owner_name: string
  outcome_comment?: string
  completed_at?: string
}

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

function formatDate(dateKey: string) {
  return dateFormatter.format(new Date(dateKey + "T00:00:00"))
}

const EMPTY_DEALS: Deal[] = []
const EMPTY_TASKS: Task[] = []

type DealRow = {
  id: string
  title: string
  deal_type: Deal["deal_type"]
  description: string | null
  amount: number | string
  status: DealStatus
  expected_close_date: string | null
  owner_user_id: string
  companies: { name: string | null } | null
  contacts: { name: string | null } | null
  pipeline_stages: { name: Deal["stage"] | null } | null
}

type TaskRow = {
  id: string
  deal_id: string
  title: string
  description: string | null
  due_date: string
  status: TaskStatus
  priority: TaskPriority
  owner_user_id: string
  outcome_comment: string | null
  completed_at: string | null
}

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Deals", href: "/deals", icon: Building2 },
  { label: "Tasks", href: "/tasks", icon: CheckCircle2 },
  { label: "Contacts", href: "/contacts", icon: Users },
  { label: "Settings", href: "/settings", icon: Settings },
] as const

type StatusFilter = "all" | TaskStatus

type AddTaskFormValues = {
  title: string
  description: string
  due_date: string
  priority: TaskPriority
  owner_name: string
}

const EMPTY_ADD_FORM: AddTaskFormValues = {
  title: "",
  description: "",
  due_date: "",
  priority: "medium",
  owner_name: "",
}

function dealStatusClasses(status: DealStatus) {
  if (status === "won") return "bg-emerald-100 text-emerald-700"
  if (status === "lost") return "bg-rose-100 text-rose-700"
  return "bg-blue-100 text-blue-700"
}

function taskStatusClasses(status: TaskStatus) {
  if (status === "completed") return "bg-emerald-100 text-emerald-700"
  return "bg-slate-100 text-slate-700"
}

function taskPriorityClasses(priority: TaskPriority) {
  if (priority === "high") return "bg-rose-100 text-rose-700"
  if (priority === "medium") return "bg-amber-100 text-amber-700"
  return "bg-slate-100 text-slate-700"
}

function buildTaskId() {
  return `t${Date.now()}`
}

export default function DealDetailsPage() {
  const supabase = useMemo(() => createClient(), [])
  const params = useParams<{ id: string }>()
  const dealId = params?.id ?? ""
  const [deals, setDeals] = useState<Deal[]>(EMPTY_DEALS)
  const [initialTasks, setInitialTasks] = useState<Task[]>(EMPTY_TASKS)

  const deal = useMemo(() => deals.find((item) => item.id === dealId) ?? null, [dealId, deals])

  const [addedTasks, setAddedTasks] = useState<Task[]>([])
  const [taskOverrides, setTaskOverrides] = useState<Record<string, Pick<Task, "status" | "outcome_comment" | "completed_at">>>({})
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [pendingFirst, setPendingFirst] = useState(true)

  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [addForm, setAddForm] = useState<AddTaskFormValues>(EMPTY_ADD_FORM)
  const [addError, setAddError] = useState<string | null>(null)
  const addTitleRef = useRef<HTMLInputElement | null>(null)

  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null)
  const [outcomeComment, setOutcomeComment] = useState("")
  const [completeError, setCompleteError] = useState<string | null>(null)
  const outcomeInputRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    if (isAddModalOpen) {
      addTitleRef.current?.focus()
    }
  }, [isAddModalOpen])

  useEffect(() => {
    if (completingTaskId) {
      outcomeInputRef.current?.focus()
    }
  }, [completingTaskId])

  useEffect(() => {
    if (!dealId) return
    let mounted = true

    async function loadDealData() {
      const [dealResult, tasksResult] = await Promise.all([
        supabase
          .from("deals")
          .select(`
            id,
            title,
            deal_type,
            description,
            amount,
            status,
            expected_close_date,
            owner_user_id,
            companies(name),
            contacts(name),
            pipeline_stages(name)
          `)
          .eq("id", dealId)
          .maybeSingle(),
        supabase
          .from("tasks")
          .select(`
            id,
            deal_id,
            title,
            description,
            due_date,
            status,
            priority,
            owner_user_id,
            outcome_comment,
            completed_at
          `)
          .eq("deal_id", dealId)
          .order("due_date", { ascending: true }),
      ])

      if (!mounted) return

      if (dealResult.error) {
        console.error("Failed to load deal details", dealResult.error)
        setDeals(EMPTY_DEALS)
      } else if (!dealResult.data) {
        setDeals(EMPTY_DEALS)
      } else {
        const row = dealResult.data as DealRow
        setDeals([
          {
            id: row.id,
            title: row.title,
            deal_type: row.deal_type,
            description: row.description ?? "",
            amount: typeof row.amount === "number" ? row.amount : Number(row.amount ?? 0),
            stage: row.pipeline_stages?.name ?? "New",
            status: row.status,
            expected_close_date: row.expected_close_date ?? new Date().toISOString().slice(0, 10),
            owner_name: row.owner_user_id.slice(0, 8),
            company_name: row.companies?.name ?? "Unknown company",
            primary_contact_name: row.contacts?.name ?? "Unknown contact",
          },
        ])
      }

      if (tasksResult.error) {
        console.error("Failed to load deal tasks", tasksResult.error)
        setInitialTasks(EMPTY_TASKS)
      } else {
        const mappedTasks = ((tasksResult.data ?? []) as TaskRow[]).map((row) => ({
          id: row.id,
          deal_id: row.deal_id,
          title: row.title,
          description: row.description ?? "",
          due_date: row.due_date.slice(0, 10),
          status: row.status,
          priority: row.priority,
          owner_name: row.owner_user_id.slice(0, 8),
          outcome_comment: row.outcome_comment ?? undefined,
          completed_at: row.completed_at ?? undefined,
        }))
        setInitialTasks(mappedTasks)
      }
    }

    void loadDealData()

    return () => {
      mounted = false
    }
  }, [dealId, supabase])

  const allDealTasks = useMemo(() => {
    const seededTasks = initialTasks.filter((task) => task.deal_id === dealId)
    const localTasks = addedTasks.filter((task) => task.deal_id === dealId)
    return [...seededTasks, ...localTasks].map((task) => {
      const override = taskOverrides[task.id]
      return override ? { ...task, ...override } : task
    })
  }, [addedTasks, dealId, initialTasks, taskOverrides])

  const availableOwners = useMemo(() => {
    const owners = new Set<string>()
    if (deal?.owner_name) owners.add(deal.owner_name)
    for (const task of allDealTasks) owners.add(task.owner_name)
    return Array.from(owners).sort((a, b) => a.localeCompare(b))
  }, [allDealTasks, deal])

  const visibleTasks = useMemo(() => {
    const filtered = allDealTasks.filter((task) => statusFilter === "all" || task.status === statusFilter)
    return filtered.sort((a, b) => {
      if (pendingFirst && a.status !== b.status) {
        return a.status === "pending" ? -1 : 1
      }
      return a.due_date.localeCompare(b.due_date)
    })
  }, [allDealTasks, pendingFirst, statusFilter])

  const completingTask = useMemo(() => allDealTasks.find((task) => task.id === completingTaskId) ?? null, [allDealTasks, completingTaskId])

  function openAddModal() {
    setAddForm({
      ...EMPTY_ADD_FORM,
      owner_name: deal?.owner_name ?? availableOwners[0] ?? "",
    })
    setAddError(null)
    setIsAddModalOpen(true)
  }

  function closeAddModal() {
    setIsAddModalOpen(false)
    setAddError(null)
  }

  function submitAddTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!deal) return

    const title = addForm.title.trim()
    if (!title) {
      setAddError("Task title is required.")
      return
    }
    if (!addForm.due_date) {
      setAddError("Due date is required.")
      return
    }
    if (!addForm.priority) {
      setAddError("Priority is required.")
      return
    }
    if (!addForm.owner_name) {
      setAddError("Owner is required.")
      return
    }

    const newTask: Task = {
      id: buildTaskId(),
      deal_id: deal.id,
      title,
      description: addForm.description.trim(),
      due_date: addForm.due_date,
      status: "pending",
      priority: addForm.priority,
      owner_name: addForm.owner_name,
    }

    setAddedTasks((previous) => [...previous, newTask])
    closeAddModal()
  }

  function beginCompleteTask(taskId: string) {
    setCompletingTaskId(taskId)
    setOutcomeComment("")
    setCompleteError(null)
  }

  function closeCompleteModal() {
    setCompletingTaskId(null)
    setCompleteError(null)
    setOutcomeComment("")
  }

  function confirmCompleteTask() {
    const trimmedComment = outcomeComment.trim()
    if (!trimmedComment || !completingTask) {
      setCompleteError("Outcome comment is required.")
      return
    }

    setTaskOverrides((previous) => ({
      ...previous,
      [completingTask.id]: {
        status: "completed",
        outcome_comment: trimmedComment,
        completed_at: new Date().toISOString(),
      },
    }))
    closeCompleteModal()
  }

  if (!deal) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-3xl">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Deal not found</CardTitle>
              <CardDescription>The deal you requested does not exist in the current data set.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline">
                <Link href="/deals">
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Back to Deals
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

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
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className={["rounded-full px-2.5 py-1 text-xs font-semibold uppercase", dealStatusClasses(deal.status)].join(" ")}>{deal.status}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{deal.stage}</span>
                </div>
                <h2 className="text-2xl font-semibold text-slate-900">{deal.title}</h2>
                <p className="mt-1 text-sm text-slate-600">{deal.company_name}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={openAddModal}>
                  <Plus className="size-4" aria-hidden="true" />
                  Add Task
                </Button>
                <Button asChild variant="outline">
                  <Link href="/deals">
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    Back to Deals
                  </Link>
                </Button>
              </div>
            </div>
          </header>

          <section className="grid gap-6 xl:grid-cols-[1fr_1.35fr]">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Deal Overview</CardTitle>
                <CardDescription>Current snapshot of this opportunity.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Company</p>
                  <p className="mt-1 text-sm font-medium text-slate-900">{deal.company_name}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Primary Contact</p>
                  <p className="mt-1 text-sm font-medium text-slate-900">{deal.primary_contact_name}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Deal Type</p>
                  <p className="mt-1 text-sm font-medium text-slate-900">{deal.deal_type}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Amount</p>
                  <p className="mt-1 text-sm font-medium text-slate-900">{moneyFormatter.format(deal.amount)}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Expected Close Date</p>
                  <p className="mt-1 text-sm font-medium text-slate-900">{formatDate(deal.expected_close_date)}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Owner</p>
                  <p className="mt-1 text-sm font-medium text-slate-900">{deal.owner_name}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Current Stage</p>
                  <p className="mt-1 inline-flex rounded-md bg-slate-100 px-2.5 py-1 text-sm font-medium text-slate-800">{deal.stage}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Description</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">{deal.description}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="text-lg">Tasks</CardTitle>
                    <CardDescription>Only tasks linked to this deal are shown.</CardDescription>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link href="/tasks">Go to all tasks</Link>
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
                  <label>
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Status</span>
                    <select
                      value={statusFilter}
                      onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                      className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                      aria-label="Filter tasks by status"
                    >
                      <option value="all">All</option>
                      <option value="pending">Pending</option>
                      <option value="completed">Completed</option>
                    </select>
                  </label>

                  <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Sort</p>
                    <p>Due date: soonest first</p>
                  </div>

                  <label className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                    <input type="checkbox" checked={pendingFirst} onChange={(event) => setPendingFirst(event.target.checked)} className="size-4 rounded border-slate-300" />
                    Pending first
                  </label>
                </div>
              </CardHeader>

              <CardContent>
                {visibleTasks.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center">
                    <p className="text-base font-semibold text-slate-900">No tasks yet for this deal</p>
                    <p className="mt-1 text-sm text-slate-600">Create your first task to start tracking next steps.</p>
                    <Button type="button" className="mt-4" onClick={openAddModal}>
                      Add first task
                    </Button>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {visibleTasks.map((task) => (
                      <li key={task.id} className="rounded-lg border border-slate-200 p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <p className="font-semibold text-slate-900">{task.title}</p>
                            {task.description ? <p className="mt-1 text-sm text-slate-600">{task.description}</p> : null}
                          </div>
                          {task.status === "pending" ? (
                            <Button type="button" size="sm" onClick={() => beginCompleteTask(task.id)}>
                              Mark Completed
                            </Button>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="size-3.5" aria-hidden="true" />
                              Completed
                            </span>
                          )}
                        </div>

                        <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-3">
                          <p className="inline-flex items-center gap-1">
                            <CalendarClock className="size-3.5" aria-hidden="true" />
                            Due {formatDate(task.due_date)}
                          </p>
                          <p className="inline-flex items-center gap-1">
                            <CircleUserRound className="size-3.5" aria-hidden="true" />
                            {task.owner_name}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <span className={["rounded-full px-2 py-0.5 text-xs font-semibold capitalize", taskStatusClasses(task.status)].join(" ")}>{task.status}</span>
                            <span className={["rounded-full px-2 py-0.5 text-xs font-semibold capitalize", taskPriorityClasses(task.priority)].join(" ")}>{task.priority}</span>
                          </div>
                        </div>

                        {task.status === "completed" && task.outcome_comment ? (
                          <div className="mt-3 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                            <p className="font-semibold">Outcome</p>
                            <p className="mt-1">{task.outcome_comment}</p>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </section>
        </main>
      </div>

      {isAddModalOpen ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4" role="presentation" onClick={closeAddModal}>
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="add-task-title" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h3 id="add-task-title" className="text-lg font-semibold text-slate-900">
                  Add Task
                </h3>
                <p className="text-sm text-slate-600">Create a task linked to this deal.</p>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={closeAddModal}>
                Close
              </Button>
            </div>

            <form onSubmit={submitAddTask} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="task-title">Title</Label>
                <Input id="task-title" ref={addTitleRef} value={addForm.title} onChange={(event) => setAddForm((previous) => ({ ...previous, title: event.target.value }))} required />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-description">Description (optional)</Label>
                <textarea
                  id="task-description"
                  value={addForm.description}
                  onChange={(event) => setAddForm((previous) => ({ ...previous, description: event.target.value }))}
                  className="min-h-20 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="task-due-date">Due Date</Label>
                  <Input id="task-due-date" type="date" value={addForm.due_date} onChange={(event) => setAddForm((previous) => ({ ...previous, due_date: event.target.value }))} required />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="task-priority">Priority</Label>
                  <select
                    id="task-priority"
                    value={addForm.priority}
                    onChange={(event) => setAddForm((previous) => ({ ...previous, priority: event.target.value as TaskPriority }))}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                    required
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-owner">Owner</Label>
                <select
                  id="task-owner"
                  value={addForm.owner_name}
                  onChange={(event) => setAddForm((previous) => ({ ...previous, owner_name: event.target.value }))}
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                  required
                >
                  {availableOwners.length === 0 ? (
                    <option value="">No owners available</option>
                  ) : (
                    availableOwners.map((ownerName) => (
                      <option key={ownerName} value={ownerName}>
                        {ownerName}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {addError ? <p className="text-sm font-medium text-rose-700">{addError}</p> : null}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={closeAddModal}>
                  Cancel
                </Button>
                <Button type="submit">Create Task</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {completingTask ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="presentation" onClick={closeCompleteModal}>
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="complete-task-title" onClick={(event) => event.stopPropagation()}>
            <h3 id="complete-task-title" className="text-lg font-semibold text-slate-900">
              Complete Task
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Add an outcome comment before marking <span className="font-medium">{completingTask.title}</span> as completed.
            </p>

            <div className="mt-4 space-y-1.5">
              <Label htmlFor="outcome-comment">Outcome Comment</Label>
              <textarea
                id="outcome-comment"
                ref={outcomeInputRef}
                value={outcomeComment}
                onChange={(event) => setOutcomeComment(event.target.value)}
                className="min-h-24 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                required
              />
            </div>

            {completeError ? <p className="mt-2 text-sm font-medium text-rose-700">{completeError}</p> : null}

            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={closeCompleteModal}>
                Cancel
              </Button>
              <Button type="button" onClick={confirmCompleteTask}>
                Confirm Completion
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
