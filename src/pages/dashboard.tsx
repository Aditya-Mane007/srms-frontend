import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { CheckCircle2Icon, CircleDashedIcon } from "lucide-react"
import { api, must } from "@/api/client"
import { useCompanies, useSelection } from "@/data"
import { Page } from "@/components/layout"
import { Skeleton } from "@/components/ui/skeleton"

/** Company-page tab each setup step links to. */
const TAB: Record<string, string> = { company: "", clients: "?tab=clients", sites: "?tab=clients", masters: "?tab=masters", designations: "?tab=masters", employees: "?tab=employees" }

/** Setup checklist for the selected company; progress and pending items come from GET /companies/:id/setup. */
export function DashboardPage() {
  const { sel } = useSelection()
  const { data: companies } = useCompanies()
  const company = companies?.find((c) => c.id === sel.companyId)
  const id = company?.id
  const { data: setup } = useQuery({
    queryKey: ["setup", id],
    enabled: !!id,
    staleTime: 0, // setup changes on other pages, which don't invalidate this key: refetch on each visit
    queryFn: () => must(api.GET("/companies/{id}/setup", { params: { path: { id: id! } } })),
  })

  if (companies && !company)
    return (
      <Page crumbs={[{ label: "Dashboard" }]}>
        <p className="text-muted-foreground">You don't have any companies assigned yet. Ask your admin to assign one.</p>
      </Page>
    )

  return (
    <Page crumbs={[{ label: "Dashboard" }]}>
      <section aria-labelledby="setup-h" className="flex max-w-2xl flex-col gap-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="setup-h" className="text-lg font-semibold">Set up {company?.name ?? "…"}</h2>
          {setup && <span className="text-sm font-medium">{setup.percent}% done</span>}
        </div>
        {setup ? (
          <div role="progressbar" aria-label="Setup progress" aria-valuenow={setup.percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${setup.percent}%` }} />
          </div>
        ) : (
          <Skeleton className="h-2 rounded-full" />
        )}
        <ol className="flex flex-col divide-y rounded-lg border">
          {!setup ? (
            <li className="flex flex-col gap-4 p-4" role="status" aria-label="Loading">
              {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-5 w-2/3" />)}
            </li>
          ) : (
            setup.steps.map((s, i) => {
              const Icon = s.done ? CheckCircle2Icon : CircleDashedIcon
              return (
                <li key={s.key} className="flex items-start gap-3 p-4">
                  <Icon aria-hidden className={s.done ? "mt-0.5 size-5 text-primary" : "mt-0.5 size-5 text-muted-foreground"} />
                  <div className="flex-1">
                    <p className="font-medium">
                      {i + 1}. <Link className="underline-offset-2 hover:underline" to={`/companies/${id}${TAB[s.key] ?? ""}`}>{s.label}</Link>
                      {!s.required && <span className="font-normal text-muted-foreground"> (optional)</span>}
                    </p>
                    {s.pending.length > 0 && (
                      <p className="text-sm text-muted-foreground">
                        {s.done ? "Optional, not set" : "Pending"}: {s.pending.join(", ")}
                      </p>
                    )}
                  </div>
                  <div className="flex w-28 shrink-0 flex-col items-end gap-1.5">
                    <span className="text-sm text-muted-foreground">{s.done ? "Done" : `${s.completed} of ${s.total}`} · {s.percent}%</span>
                    <div role="progressbar" aria-label={`${s.label} progress`} aria-valuenow={s.percent} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${s.percent}%` }} />
                    </div>
                  </div>
                </li>
              )
            })
          )}
        </ol>
      </section>
    </Page>
  )
}
