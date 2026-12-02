import { useEffect, useState } from "react"
import { useNavigate } from "react-router"
import { useQueries } from "@tanstack/react-query"
import { BriefcaseIcon, BuildingIcon, FileTextIcon, SearchIcon, UserIcon } from "lucide-react"
import { api, must } from "@/api/client"
import { useCan } from "@/access"
import { useCompanies, useSelection } from "@/data"
import { Button } from "@/components/ui/button"
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command"

const PAGES: { label: string; to: string; need?: string[] }[] = [
  { label: "Dashboard", to: "/" },
  { label: "Companies", to: "/companies", need: ["companies:read"] },
  { label: "Registers", to: "/registers" },
  { label: "Users", to: "/users", need: ["users:manage", "companies:assign"] },
  { label: "Roles", to: "/roles", need: ["roles:manage", "users:manage"] },
]

const has = (s: string, q: string) => s.toLowerCase().includes(q.toLowerCase())

/** Ctrl+K (or the top-bar button): companies, clients, employees and pages in one box. */
export function Search() {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const [dq, setDq] = useState("")
  const navigate = useNavigate()
  const can = useCan()
  const { select } = useSelection()
  const { data: companies = [] } = useCompanies()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    addEventListener("keydown", onKey)
    return () => removeEventListener("keydown", onKey)
  }, [])
  useEffect(() => {
    const t = setTimeout(() => setDq(q.trim()), 250)
    return () => clearTimeout(t)
  }, [q])

  // shortcut: one request per company per search for clients and employees; fine for a tenant's handful of companies, add a backend /search when tenants have dozens
  const search = open && dq.length >= 2
  const per = (kind: "clients" | "employees", need: string) =>
    companies.map((c) => ({
      queryKey: ["search", kind, c.id, dq],
      enabled: search && can(need),
      staleTime: 30_000,
      queryFn: () =>
        must(api.GET(`/companies/{id}/${kind}`, { params: { path: { id: c.id }, query: { q: dq, limit: 5, offset: 0 } } })).then((r) =>
          r.data.map((x) => ({ ...x, company: c })),
        ),
    }))
  const clients = useQueries({ queries: per("clients", "clients:read") }).flatMap((r) => (r.data ?? []) as unknown as { id: string; name: string; code: string; company: (typeof companies)[number] }[])
  const employees = useQueries({ queries: per("employees", "employees:read") }).flatMap((r) => (r.data ?? []) as unknown as { id: string; name: string; empCode: string; company: (typeof companies)[number] }[])

  const go = (to: string, companyId?: string) => {
    if (companyId) select({ companyId })
    setOpen(false)
    setQ("")
    navigate(to)
  }
  const cos = q.trim() ? companies.filter((c) => has(c.name, q) || has(c.code, q)).slice(0, 5) : []
  const pages = PAGES.filter((p) => (!p.need || can(...p.need)) && (!q.trim() || has(p.label, q)))

  return (
    <>
      <Button variant="outline" size="sm" className="justify-start text-muted-foreground w-36 sm:w-64" onClick={() => setOpen(true)}>
        <SearchIcon /> Search <kbd className="ml-auto hidden rounded border px-1 text-[10px] sm:inline">Ctrl K</kbd>
      </Button>
      <CommandDialog className="top-[15%] sm:max-w-2xl" open={open} onOpenChange={setOpen} title="Search" description="Find a company, client, employee or page">
        {/* results are filtered here and by the API, not by cmdk */}
        <Command shouldFilter={false}>
        <CommandInput className="h-11 text-base" placeholder="Search companies, clients, employees…" value={q} onValueChange={setQ} />
        <CommandList className="h-[26rem] max-h-none p-1">
          <CommandEmpty>{search ? "No matches." : "Type at least 2 letters to search clients and employees."}</CommandEmpty>
          {cos.length > 0 && (
            <CommandGroup heading="Companies">
              {cos.map((c) => (
                <CommandItem key={c.id} value={`co-${c.id}`} onSelect={() => go(`/companies/${c.id}`, c.id)}>
                  <BuildingIcon /> {c.name} <CommandShortcut>{c.code}</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {search && clients.length > 0 && (
            <CommandGroup heading="Clients">
              {clients.map((c) => (
                <CommandItem key={c.id} value={`cl-${c.id}`} onSelect={() => go(`/companies/${c.company.id}/clients/${c.id}`, c.company.id)}>
                  <BriefcaseIcon /> {c.name} <CommandShortcut>{c.code} · {c.company.code}</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {search && employees.length > 0 && (
            <CommandGroup heading="Employees">
              {employees.map((e) => (
                <CommandItem key={e.id} value={`em-${e.id}`} onSelect={() => go(`/companies/${e.company.id}?tab=employees&employees_q=${encodeURIComponent(e.empCode)}`, e.company.id)}>
                  <UserIcon /> {e.name} <CommandShortcut>{e.empCode} · {e.company.code}</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {pages.length > 0 && (
            <CommandGroup heading="Pages">
              {pages.map((p) => (
                <CommandItem key={p.to} value={`pg-${p.to}`} onSelect={() => go(p.to)}>
                  <FileTextIcon /> {p.label} <CommandShortcut>Go to</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
        <div className="flex items-center gap-4 border-t px-3 py-2 text-xs text-muted-foreground">
          <span><kbd className="rounded border bg-muted px-1 font-sans text-[10px]">↑</kbd> <kbd className="rounded border bg-muted px-1 font-sans text-[10px]">↓</kbd> to move</span>
          <span><kbd className="rounded border bg-muted px-1 font-sans text-[10px]">Enter</kbd> to open</span>
          <span><kbd className="rounded border bg-muted px-1 font-sans text-[10px]">Esc</kbd> to close</span>
          <span className="ml-auto">Clients and employees need 2+ letters</span>
        </div>
        </Command>
      </CommandDialog>
    </>
  )
}
