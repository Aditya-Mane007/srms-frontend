import type { ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { AlertCircleIcon, CheckCircle2Icon, CircleDashedIcon, FileSpreadsheetIcon, HistoryIcon } from "lucide-react"
import { api, must } from "@/api/client"
import { useCan } from "@/access"
import { ALL, useCompanies, useSelection } from "@/data"
import { Page } from "@/components/layout"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

/** Company-page tab each setup step links to. */
const TAB: Record<string, string> = { company: "", clients: "?tab=clients", sites: "?tab=clients", masters: "?tab=masters", employees: "?tab=employees" }
const SLOTS = [["paysheet", "Paysheet"], ["attendance", "Attendance"], ["leave", "Leave"]] as const

const monthLabel = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" })
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })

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
  return <CompanyDashboard id={company?.id} name={company?.name} />
}

function Stat({ label, value, hint }: { label: string; value?: number; hint?: string }) {
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-1">
        <span className="text-sm text-muted-foreground">{label}</span>
        {value === undefined ? <Skeleton className="h-7 w-12" /> : <span className="text-2xl font-semibold">{value}</span>}
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </CardContent>
    </Card>
  )
}

function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

const Lines = ({ n = 3 }: { n?: number }) => (
  <div className="flex flex-col gap-3" role="status" aria-label="Loading">
    {Array.from({ length: n }, (_, i) => <Skeleton key={i} className="h-4 w-2/3" />)}
  </div>
)

function Activity({ items }: { items?: { at: string; userName: string | null; summary: string; companyCode?: string | null }[] }) {
  if (!items) return <Lines />
  if (!items.length) return <p className="text-sm text-muted-foreground">No activity yet.</p>
  return (
    <ul className="flex flex-col gap-3">
      {items.map((a, i) => (
        <li key={i} className="text-sm">
          <p>
            {a.companyCode && <span className="font-medium">{a.companyCode} · </span>}
            {a.summary}
          </p>
          <p className="text-xs text-muted-foreground">
            {a.userName ?? "System"} · {when(a.at)}
          </p>
        </li>
      ))}
    </ul>
  )
}

function CompanyDashboard({ id, name }: { id?: string; name?: string }) {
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

  return (
    <Page crumbs={[{ label: "Dashboard" }]} description={name ?? "…"}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Clients" value={c?.clients} />
        <Stat label="Sites" value={c?.sites} />
        <Stat label="Employees" value={c?.employees} hint={c && `${c.joinedThisMonth} joined, ${c.leftThisMonth} left this month`} />
        <Stat label="Registers generated" value={c?.generationsThisYear} hint="This year" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title={o ? `Registers for ${monthLabel(o.month.month)}` : "Registers"}>
          {!o ? (
            <Lines />
          ) : (
            <div className="flex flex-col gap-3 text-sm">
              <ul className="flex flex-wrap gap-2" aria-label="Uploads">
                {SLOTS.map(([slot, label]) => {
                  const done = uploaded.has(slot)
                  const Icon = done ? CheckCircle2Icon : CircleDashedIcon
                  return (
                    <li key={slot}>
                      <Badge variant={done ? "default" : "outline"}>
                        <Icon aria-hidden /> {label}
                        <span className="sr-only">{done ? " uploaded" : " not uploaded"}</span>
                      </Badge>
                    </li>
                  )
                })}
              </ul>
              <p className="text-muted-foreground">
                {o.month.generated ? `Generated ${when(o.month.generated.generatedAt)}${o.month.generated.generatedByName ? ` by ${o.month.generated.generatedByName}` : ""}` : "Not generated yet."}
              </p>
              <Button variant="outline" size="sm" className="self-start" render={<Link to={`/companies/${id}?tab=registers`} />}>
                <FileSpreadsheetIcon /> Open registers
              </Button>
            </div>
          )}
        </Section>

        <Section title={setup ? `Setup · ${setup.percent}% done` : "Setup"}>
          {!setup ? (
            <Lines n={5} />
          ) : (
            <ol className="flex flex-col gap-3">
              {setup.steps.map((s) => {
                const Icon = s.done ? CheckCircle2Icon : CircleDashedIcon
                return (
                  <li key={s.key} className="flex items-start gap-2 text-sm">
                    <Icon aria-hidden className={s.done ? "mt-0.5 size-4 text-primary" : "mt-0.5 size-4 text-muted-foreground"} />
                    <div className="flex-1">
                      <Link className="font-medium underline-offset-2 hover:underline" to={`/companies/${id}${TAB[s.key] ?? ""}`}>
                        {s.label}
                      </Link>
                      {!s.required && <span className="text-muted-foreground"> (optional)</span>}
                      {s.pending.length > 0 && (
                        <p className="text-muted-foreground">
                          {s.done ? "Optional, not set" : "Pending"}: {s.pending.join(", ")}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-muted-foreground">{s.done ? "Done" : `${s.completed} of ${s.total}`}</span>
                  </li>
                )
              })}
            </ol>
          )}
        </Section>

        {can("audit:read") && (
          <Section title="Recent activity">
            <Activity items={o?.recentActivity} />
          </Section>
        )}

        <Section title="Recent generations">
          {!o ? (
            <Lines />
          ) : !o.recentGenerations.length ? (
            <p className="text-sm text-muted-foreground">No registers generated yet.</p>
          ) : (
            <ul className="flex flex-col gap-3 text-sm">
              {o.recentGenerations.map((g) => (
                <li key={g.id}>
                  <p className="font-medium">{monthLabel(g.month)}</p>
                  <p className="text-xs text-muted-foreground">
                    {g.generatedByName ?? "System"} · {when(g.generatedAt)}
                  </p>
                </li>
              ))}
              <li>
                <Button variant="outline" size="sm" render={<Link to={`/companies/${id}?tab=history`} />}>
                  <HistoryIcon /> View history
                </Button>
              </li>
            </ul>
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
        <Stat label="Employees" value={t?.employees} />
        <Stat label="Registers generated" value={t?.generatedThisMonth} hint={t && `This month, of ${plural(t.companies, "company", "companies")}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Section title="Companies" className="lg:col-span-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Company</TableHead>
                <TableHead className="text-right">Setup</TableHead>
                <TableHead className="text-right">Employees</TableHead>
                <TableHead className="text-right">Uploads</TableHead>
                <TableHead>Generated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!o ? (
                <TableRow>
                  <TableCell colSpan={5}>
                    <Lines />
                  </TableCell>
                </TableRow>
              ) : (
                o.companies.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <button type="button" className="text-left font-medium underline-offset-2 hover:underline" onClick={() => select({ companyId: c.id })}>
                        {c.name}
                      </button>
                      <p className="text-xs text-muted-foreground">{c.code}</p>
                    </TableCell>
                    <TableCell className="text-right">{c.setupPercent}%</TableCell>
                    <TableCell className="text-right">{c.employees}</TableCell>
                    <TableCell className="text-right">{c.uploads} of 3</TableCell>
                    <TableCell className="text-muted-foreground">{c.generatedAt ? when(c.generatedAt) : "Not yet"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Section>

        <Section title="Needs attention">
          {!o ? (
            <Lines />
          ) : !o.attention.length ? (
            <p className="text-sm text-muted-foreground">Nothing needs attention.</p>
          ) : (
            <ul className="flex flex-col gap-3 text-sm">
              {o.attention.map((a) => (
                <li key={a.companyId} className="flex items-start gap-2">
                  <AlertCircleIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
                  <span>
                    <button type="button" className="font-medium underline-offset-2 hover:underline" onClick={() => select({ companyId: a.companyId })}>
                      {a.companyCode}
                    </button>
                    : {a.text}
                  </span>
                </li>
              ))}
            </ul>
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
