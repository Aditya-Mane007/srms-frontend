import type { ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { AlertCircleIcon, CheckCircle2Icon, CheckIcon, CircleDashedIcon, FileSpreadsheetIcon, HistoryIcon } from "lucide-react"
import { api, must } from "@/api/client"
import { useCan } from "@/access"
import { ALL, useCompanies, useSelection } from "@/data"
import { Page } from "@/components/layout"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Ago } from "@/components/ago"

/** Company-page tab each setup step links to. */
const TAB: Record<string, string> = { company: "", clients: "?tab=clients", sites: "?tab=clients", masters: "?tab=masters", employees: "?tab=employees" }
const SLOTS = [["paysheet", "Paysheet"], ["attendance", "Attendance"], ["leave", "Leave"]] as const
const WARN = "border-transparent bg-amber-500/15 text-amber-700 dark:text-amber-400"
const OK = "border-transparent bg-accent text-accent-foreground"

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const monthLabel = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" })
/** Register status: label and badge colours (gray, amber, theme blue, green; out of date is amber). */
export const STATUS = {
  not_started: ["Not started", "border-transparent bg-muted text-muted-foreground"],
  uploading: ["Uploading", WARN],
  ready: ["Ready to generate", OK],
  generated: ["Generated", "border-transparent bg-green-500/10 text-green-700 dark:text-green-400"],
  stale: ["Out of date", WARN],
} as const

/** All companies overview for All companies users; otherwise the selected company's dashboard. */
export function DashboardPage() {
  const { sel } = useSelection()
  const { data: companies } = useCompanies()
  const company = companies?.find((c) => c.id === sel.companyId)

  if (sel.companyId === ALL) return <AllCompanies />
  if (companies && !company)
    return (
      <Page crumbs={[{ label: "Dashboard" }]}>
        <p className="text-muted-foreground">You don't have any companies assigned yet. Ask your admin to assign one.</p>
      </Page>
    )
  return <CompanyDashboard id={company?.id} label={company && `${company.name} · ${company.code}`} />
}

function Stat({ label, value, hint }: { label: string; value?: ReactNode; hint?: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg bg-muted px-4 py-3">
      <span className="text-sm text-muted-foreground">{label}</span>
      {value === undefined ? <Skeleton className="my-1 h-7 w-12" /> : <span className="text-2xl font-semibold">{value}</span>}
      <span className="text-xs text-muted-foreground">{hint ?? " "}</span>
    </div>
  )
}

function Section({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={`shrink-0 ${className ?? ""}`}>
      <CardHeader className="flex items-center justify-between">
        <CardTitle>{title}</CardTitle>
        {aside && <span className="text-sm text-muted-foreground">{aside}</span>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

/** Divided rows: label left, value right. */
const Rows = ({ children }: { children: ReactNode }) => <ul className="flex flex-col divide-y text-sm [&>li]:flex [&>li]:items-center [&>li]:justify-between [&>li]:gap-3 [&>li]:py-2">{children}</ul>

const Lines = ({ n = 3 }: { n?: number }) => (
  <div className="flex flex-col gap-3" role="status" aria-label="Loading">
    {Array.from({ length: n }, (_, i) => <Skeleton key={i} className="h-4 w-2/3" />)}
  </div>
)

function Bar({ percent, className }: { percent: number; className?: string }) {
  return (
    <div role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Setup progress" className={`h-1.5 overflow-hidden rounded-full bg-muted ${className ?? ""}`}>
      <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
    </div>
  )
}

function Activity({ items }: { items?: { at: string; userName: string | null; summary: string; companyCode?: string | null }[] }) {
  if (!items) return <Lines />
  if (!items.length) return <p className="text-sm text-muted-foreground">No activity yet.</p>
  return (
    <Rows>
      {items.map((a, i) => (
        <li key={i}>
          <span className="flex min-w-0 items-center gap-2">
            {a.companyCode && <Badge variant="outline">{a.companyCode}</Badge>}
            <span className="truncate">{a.summary}</span>
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {a.userName ?? "System"} · <Ago iso={a.at} />
          </span>
        </li>
      ))}
    </Rows>
  )
}

function CompanyDashboard({ id, label }: { id?: string; label?: string }) {
  const can = useCan()
  const { data: o } = useQuery({
    queryKey: ["overview", id],
    enabled: !!id,
    staleTime: 0,
    queryFn: () => must(api.GET("/companies/{id}/overview", { params: { path: { id: id! } } })),
  })
  const { data: setup } = useQuery({
    queryKey: ["setup", id],
    enabled: !!id,
    staleTime: 0, // setup changes on other pages, which don't invalidate this key: refetch on each visit
    queryFn: () => must(api.GET("/companies/{id}/setup", { params: { path: { id: id! } } })),
  })
  const c = o?.counts
  const uploaded = new Set(o?.month.uploads.map((u) => u.slot))
  const pendingSteps = setup?.steps.filter((s) => !s.done).length

  return (
    <Page
      crumbs={[{ label: "Dashboard" }]}
      description={label ?? "…"}
      actions={
        id && can("monthly:read") && (
          <Button variant="outline" render={<Link to={`/companies/${id}?tab=registers`} />}>
            <FileSpreadsheetIcon /> Open registers
          </Button>
        )
      }
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Clients" value={c?.clients} hint={c && plural(c.sites, "site")} />
        <Stat label="Employees" value={c?.employees} hint={c && `+${c.joinedThisMonth} joined · ${c.leftThisMonth} left this month`} />
        <Stat label="Setup" value={setup && `${setup.percent}%`} hint={pendingSteps === undefined ? undefined : pendingSteps ? `${plural(pendingSteps, "step")} pending` : "Complete"} />
        <Stat label="Registers generated" value={c?.generationsThisYear} hint="This year" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title={o ? `${monthLabel(o.month.month)} registers` : "Registers"}>
          {!o ? (
            <Lines />
          ) : (
            <div className="flex flex-col gap-3">
              <ul className="flex flex-wrap gap-1.5" aria-label="Uploads">
                {SLOTS.map(([slot, name]) => {
                  const done = uploaded.has(slot)
                  return (
                    <li key={slot}>
                      <Badge variant="outline" className={done ? OK : "text-muted-foreground"}>
                        {done ? <CheckIcon aria-hidden /> : <CircleDashedIcon aria-hidden />} {name}
                        <span className="sr-only">{done ? " uploaded" : " not uploaded"}</span>
                      </Badge>
                    </li>
                  )
                })}
              </ul>
              <Rows>
                <li>
                  <span>Uploads</span>
                  <span className="text-muted-foreground">{uploaded.size} of 3</span>
                </li>
                <li>
                  <span>Generated</span>
                  {o.month.generated ? (
                    <span className="text-muted-foreground">
                      <Ago iso={o.month.generated.generatedAt} />
                      {o.month.generated.generatedByName && ` · ${o.month.generated.generatedByName}`}
                      {o.month.stale && <Badge className={`ml-2 ${WARN}`}>Out of date</Badge>}
                    </span>
                  ) : (
                    <Badge className={WARN}>Not yet</Badge>
                  )}
                </li>
              </Rows>
            </div>
          )}
        </Section>

        <Section title="Setup" aside={setup && `${setup.percent}%`}>
          {!setup ? (
            <Lines n={5} />
          ) : (
            <>
              <Bar percent={setup.percent} className="mb-1" />
              <Rows>
                {setup.steps.map((s) => (
                  <li key={s.key}>
                    <span className="flex min-w-0 items-center gap-2">
                      {s.done ? <CheckCircle2Icon aria-hidden className="size-4 shrink-0 text-primary dark:text-accent-foreground" /> : <CircleDashedIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
                      <Link className="underline-offset-2 hover:underline" to={`/companies/${id}${TAB[s.key] ?? ""}`}>
                        {s.label}
                      </Link>
                      {!s.done && s.pending.length > 0 && <span className="truncate text-xs text-muted-foreground">· {s.pending.join(", ")}</span>}
                    </span>
                    <span className="shrink-0 text-muted-foreground">{s.done ? "Done" : `${s.completed} of ${s.total}`}</span>
                  </li>
                ))}
              </Rows>
            </>
          )}
        </Section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {can("audit:read") && (
          <Section title="Recent activity" className="lg:col-span-2">
            <Activity items={o?.recentActivity} />
          </Section>
        )}
        <Section title="Recent generations">
          {!o ? (
            <Lines />
          ) : (
            <div className="flex flex-col gap-3">
              {o.recentGenerations.length ? (
                <Rows>
                  {o.recentGenerations.map((g) => (
                    <li key={g.id}>
                      <span>{monthLabel(g.month)}</span>
                      <span className="text-xs text-muted-foreground">
                        {g.generatedByName ?? "System"} · <Ago iso={g.generatedAt} />
                      </span>
                    </li>
                  ))}
                </Rows>
              ) : (
                <p className="text-sm text-muted-foreground">None yet.</p>
              )}
              {can("registers:download") && (
                <Button variant="outline" size="sm" className="self-start" render={<Link to={`/companies/${id}?tab=history`} />}>
                  <HistoryIcon /> View history
                </Button>
              )}
            </div>
          )}
        </Section>
      </div>
    </Page>
  )
}

function AllCompanies() {
  const can = useCan()
  const { select } = useSelection()
  const { data: o } = useQuery({ queryKey: ["overview"], staleTime: 0, queryFn: () => must(api.GET("/overview")) })
  const t = o?.totals

  return (
    <Page crumbs={[{ label: "Dashboard" }]} description={`All companies${o ? ` · ${monthLabel(o.month)}` : ""}`}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Companies" value={t?.companies} hint={t && `${t.companiesSetUp} fully set up`} />
        <Stat label="Clients" value={t?.clients} hint={t && plural(t.sites, "site")} />
        <Stat label="Employees" value={t?.employees} hint="Across all companies" />
        <Stat
          label="Generated this month"
          value={
            t && (
              <>
                {t.generatedThisMonth} <span className="text-sm font-normal text-muted-foreground">/ {t.companies}</span>
              </>
            )
          }
          hint="Companies"
        />
      </div>

      <Section title="Companies">
        {/* phones: one card per company instead of a sideways-scrolling table */}
        <ul className="flex flex-col gap-2 md:hidden" aria-label="Companies">
          {!o ? (
            <Lines />
          ) : (
            o.companies.map((c) => (
              <li key={c.id} className="flex flex-col gap-1.5 rounded-lg border px-3 py-2.5 text-sm">
                <span className="flex items-center justify-between gap-2">
                  <button type="button" className="min-w-0 truncate text-left font-medium text-primary underline-offset-2 hover:underline dark:text-accent-foreground" onClick={() => select({ companyId: c.id })}>
                    {c.name}
                  </button>
                  <Badge className={`shrink-0 ${STATUS[c.registerStatus][1]}`}>{STATUS[c.registerStatus][0]}</Badge>
                </span>
                <span className="text-xs text-muted-foreground">
                  {c.code} · {c.employees} employees
                  {c.registerStatus === "uploading" && ` · Missing ${c.missingSlots.join(", ")}`}
                </span>
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Bar percent={c.setupPercent} className="flex-1" />
                  {c.setupPercent}% set up
                </span>
              </li>
            ))
          )}
        </ul>
        <Table className="max-md:hidden">
          <TableHeader>
            <TableRow>
              <TableHead>Company</TableHead>
              <TableHead>Setup</TableHead>
              <TableHead className="text-right">Employees</TableHead>
              <TableHead>Register status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!o ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <Lines />
                </TableCell>
              </TableRow>
            ) : (
              o.companies.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <button type="button" className="text-left font-medium text-primary underline-offset-2 hover:underline dark:text-accent-foreground" onClick={() => select({ companyId: c.id })}>
                      {c.name}
                    </button>
                    <p className="text-xs text-muted-foreground">{c.code}</p>
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      <Bar percent={c.setupPercent} className="w-20" />
                      {c.setupPercent}%
                    </span>
                  </TableCell>
                  <TableCell className="text-right">{c.employees}</TableCell>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge className={STATUS[c.registerStatus][1]}>{STATUS[c.registerStatus][0]}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {c.registerStatus === "generated" && c.generatedAt
                          ? new Date(c.generatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })
                          : c.registerStatus === "uploading" && `Missing ${c.missingSlots.join(", ")}`}
                      </span>
                    </span>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Section title="Needs attention">
          {!o ? (
            <Lines />
          ) : !o.attention.length ? (
            <p className="text-sm text-muted-foreground">Nothing needs attention.</p>
          ) : (
            <Rows>
              {o.attention.map((a) => (
                <li key={a.companyId} className="justify-start!">
                  <span className="flex items-start gap-2">
                    <AlertCircleIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>
                      <button type="button" className="font-medium underline-offset-2 hover:underline" onClick={() => select({ companyId: a.companyId })}>
                        {a.companyCode}
                      </button>{" "}
                      · {a.text}
                    </span>
                  </span>
                </li>
              ))}
            </Rows>
          )}
        </Section>
        {can("audit:read_all") && (
          <Section title="Recent activity" className="lg:col-span-2">
            <Activity items={o?.recentActivity} />
          </Section>
        )}
      </div>
    </Page>
  )
}
