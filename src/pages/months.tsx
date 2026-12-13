import { useNavigate, useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { CheckIcon, MinusIcon } from "lucide-react"
import { api, must } from "@/api/client"
import { Page } from "@/components/layout"
import { MonthPicker, readMonth } from "@/components/month-registers"
import { STATUS } from "@/pages/dashboard"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

type Status = keyof typeof STATUS
const STEPS = [["paysheet", "Paysheet"], ["attendance", "Attendance"], ["leave", "Leave"]] as const

function Done({ on, label }: { on?: boolean; label: string }) {
  if (on === undefined) return <span className="text-muted-foreground" title="Not known yet">—</span>
  return on ? <CheckIcon className="size-4 text-green-700 dark:text-green-400" aria-label={`${label} done`} /> : <MinusIcon className="size-4 text-muted-foreground" aria-label={`${label} missing`} />
}

/** Every company's progress for one month: HRMS import, the three uploads, and register status. */
export function MonthsPage() {
  const [sp, setSp] = useSearchParams()
  const navigate = useNavigate()
  const month = readMonth(sp.get("month"))
  const q = sp.get("q") ?? ""
  const status = sp.get("status") as Status | null
  const set = (k: string, v: string | null) => setSp((p) => (v ? p.set(k, v) : p.delete(k), p), { replace: true })

  const { data: o } = useQuery({
    queryKey: ["overview", "month", month],
    staleTime: 0,
    // shortcut: ?month= and hrmsImported are typed by hand until the backend adds them to openapi.json
    queryFn: () => must(api.GET("/overview", { params: { query: { month } } } as never)) as Promise<{
      month: string
      companies: { id: string; name: string; code: string; registerStatus: Status; missingSlots: string[]; generatedAt: string | null; hrmsImported?: boolean }[]
    }>,
  })
  // until the backend takes ?month=, it answers for the working month only: say so instead of showing wrong ticks
  const other = o && o.month !== month
  const all = o?.companies ?? []
  const count = (s: Status) => all.filter((c) => c.registerStatus === s).length
  const rows = all.filter((c) => (!status || c.registerStatus === status) && `${c.name} ${c.code}`.toLowerCase().includes(q.toLowerCase()))
  const open = (id: string) => navigate(`/companies/${id}?tab=registers&month=${month}`)
  const label = new Date(`${month}-01T00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" })

  return (
    <Page crumbs={[{ label: "Months" }]} description={`Every company's files and registers for ${label}`} actions={<div className="flex gap-2"><MonthPicker /></div>}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="group" aria-label="Filter by status">
        {(Object.keys(STATUS) as Status[]).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            onClick={() => set("status", status === s ? null : s)}
            className={`rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent/50 ${status === s ? "border-primary ring-1 ring-primary" : ""}`}
          >
            <p className="text-sm text-muted-foreground">{STATUS[s][0]}</p>
            <p className="text-2xl font-semibold">{o && !other ? count(s) : "—"}</p>
          </button>
        ))}
      </div>
      <Input type="search" aria-label="Search companies" placeholder="Search companies…" className="w-full sm:w-64" value={q} onChange={(e) => set("q", e.target.value || null)} />
      {other ? (
        <p className="rounded-xl border p-6 text-center text-sm text-muted-foreground">Status for {label} isn't available yet. Pick the working month, or open a company's Registers tab.</p>
      ) : (
        <>
          <ul className="flex flex-col gap-2 md:hidden" aria-label="Companies">
            {!o ? <Skeleton className="h-16" /> : rows.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => open(c.id)} className="flex w-full flex-col gap-1 rounded-lg border px-3 py-2.5 text-left text-sm">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{c.name}</span>
                    <Badge className={`shrink-0 ${STATUS[c.registerStatus][1]}`}>{STATUS[c.registerStatus][0]}</Badge>
                  </span>
                  <span className="text-xs text-muted-foreground">{c.code}{c.missingSlots.length > 0 && ` · Missing ${c.missingSlots.join(", ")}`}</span>
                </button>
              </li>
            ))}
          </ul>
          <Table className="max-md:hidden">
            <TableHeader>
              <TableRow>
                <TableHead>Company</TableHead>
                <TableHead>HRMS</TableHead>
                {STEPS.map(([, l]) => <TableHead key={l}>{l}</TableHead>)}
                <TableHead>Registers</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!o ? (
                <TableRow><TableCell colSpan={6}><Skeleton className="h-16" /></TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="h-16 text-center text-muted-foreground">No companies match.</TableCell></TableRow>
              ) : rows.map((c) => (
                <TableRow key={c.id} className="cursor-pointer" onClick={() => open(c.id)}>
                  <TableCell>
                    <button type="button" className="text-left font-medium text-primary underline-offset-2 hover:underline dark:text-accent-foreground" onClick={() => open(c.id)}>{c.name}</button>
                    <p className="text-xs text-muted-foreground">{c.code}</p>
                  </TableCell>
                  <TableCell><Done on={c.hrmsImported} label="HRMS" /></TableCell>
                  {STEPS.map(([s, l]) => <TableCell key={s}><Done on={!c.missingSlots.includes(s)} label={l} /></TableCell>)}
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge className={STATUS[c.registerStatus][1]}>{STATUS[c.registerStatus][0]}</Badge>
                      {c.generatedAt && <span className="text-xs text-muted-foreground">{new Date(c.generatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </Page>
  )
}
