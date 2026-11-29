import { createContext, useContext, useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { api, must, type Schemas } from "@/api/client"
import { usePermissions } from "@/access"

// every page, 100 at a time (the backend max), so the switcher and pickers are never cut short
export async function allCompanies() {
  const all: Schemas["Company"][] = []
  for (;;) {
    const r = await must(api.GET("/companies", { params: { query: { limit: 100, offset: all.length } } }))
    all.push(...r.data)
    if (!r.data.length || all.length >= r.meta.total_items) return all
  }
}

export const useCompanies = () => useQuery({ queryKey: ["companies"], queryFn: allCompanies })

export const useCompany = (id?: string) =>
  useQuery({
    queryKey: ["companies", id],
    enabled: !!id,
    queryFn: () => must(api.GET("/companies/{id}", { params: { path: { id: id! } } })),
  })

export const useClient = (companyId?: string, id?: string) =>
  useQuery({
    queryKey: ["clients", companyId, id],
    enabled: !!id,
    queryFn: () => must(api.GET("/clients/{id}", { params: { path: { id: id! } } })),
  })

export const useClients = (companyId?: string) =>
  useQuery({
    queryKey: ["clients", companyId],
    enabled: !!companyId,
    queryFn: () => must(api.GET("/companies/{id}/clients", { params: { path: { id: companyId! } } })).then((r) => r.data),
  })

export const useSites = (clientId?: string) =>
  useQuery({
    queryKey: ["sites", clientId],
    enabled: !!clientId,
    queryFn: () => must(api.GET("/clients/{id}/sites", { params: { path: { id: clientId! } } })).then((r) => r.data),
  })

export const useStates = () =>
  useQuery({ queryKey: ["states"], staleTime: Infinity, queryFn: () => must(api.GET("/states")).then((r) => r.data) })

export const useSkillCategories = (companyId?: string) =>
  useQuery({
    queryKey: ["skill-categories", companyId],
    enabled: !!companyId,
    queryFn: () => must(api.GET("/companies/{id}/skill-categories", { params: { path: { id: companyId! } } })).then((r) => r.data),
  })

export const useMinimumWages = (companyId?: string) =>
  useQuery({
    queryKey: ["minimum-wages", companyId],
    enabled: !!companyId,
    queryFn: () => must(api.GET("/companies/{id}/minimum-wages", { params: { path: { id: companyId! } } })).then((r) => r.data),
  })

export const useDesignations = (companyId?: string) =>
  useQuery({
    queryKey: ["designations", companyId],
    enabled: !!companyId,
    queryFn: () => must(api.GET("/companies/{id}/designations", { params: { path: { id: companyId! } } })).then((r) => r.data),
  })

/** "EGL Blue Bay" -> "EGL-BLUE-BAY"; same rule as the backend's locationCode. */
export const locationCode = (location: string) =>
  location.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "")

// ---- the Company → Client picker every page follows ----------------------------

/** Switcher value meaning "every company" (only for users with All companies access). */
export const ALL = "all"
type Pick = { companyId?: string; clientId?: string }
// per tab (sessionStorage): every new visit starts at the default, All companies for users with access to all
const KEY = "srms.selection"
const load = (): Pick => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Pick
  } catch {
    return {}
  }
}

const SelCtx = createContext<{ sel: Pick; select: (p: Pick) => void } | null>(null)

export function SelectionProvider({ children }: { children: ReactNode }) {
  const [stored, setSel] = useState<Pick>(load)
  const { data: companies } = useCompanies()
  const { data: me } = usePermissions()

  // All companies users default to ALL; others (or a stale pick) fall back to the first company
  const valid = companies?.some((c) => c.id === stored.companyId) || (me?.companiesAll && stored.companyId === ALL)
  const sel = companies && me && !valid ? { companyId: me.companiesAll ? ALL : companies[0]?.id } : stored

  const select = (p: Pick) => {
    setSel(p)
    try {
      sessionStorage.setItem(KEY, JSON.stringify(p))
    } catch {
      /* storage blocked: the pick lasts for this tab only */
    }
  }
  return <SelCtx.Provider value={{ sel, select }}>{children}</SelCtx.Provider>
}

export function useSelection() {
  const v = useContext(SelCtx)
  if (!v) throw new Error("useSelection outside SelectionProvider")
  return v
}
