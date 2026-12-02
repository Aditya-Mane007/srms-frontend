import { toast } from "sonner"
import { Fragment, Suspense, useEffect, useState, type FormEvent, type ReactNode } from "react"
import { Link, Navigate, Outlet, useLocation } from "react-router"
import { MoonIcon, SunIcon } from "lucide-react"
import { usePermissions } from "@/access"
import { useAuth } from "@/auth"
import { SelectionProvider } from "@/data"
import { AppSidebar } from "@/components/app-sidebar"
import { Button } from "@/components/ui/button"
import { Search } from "@/components/search"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { NetworkBanner, OfflineScreen } from "@/components/network"
import { DelayedPageSkeleton, PageLoadGate, Splash } from "@/components/skeletons"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"

function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"))
  const toggle = () => {
    document.documentElement.classList.toggle("dark", !dark)
    try {
      localStorage.setItem("srms.theme", dark ? "light" : "dark")
    } catch {
      /* storage blocked: theme lasts for this tab */
    }
    setDark(!dark)
  }
  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>
      {dark ? <SunIcon /> : <MoonIcon />}
    </Button>
  )
}

/** Signed-in shell (sidebar-07). Sends signed-out users to Login, remembering the page. */
export function AppLayout() {
  const { auth, restore } = useAuth()
  const location = useLocation()
  const perms = usePermissions()
  if (auth.status === "offline") return <OfflineScreen onRetry={restore} />
  if (auth.status === "loading" || (auth.status === "in" && perms.isPending)) return <Splash />
  if (auth.status === "out") return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return (
    <SelectionProvider>
      <SidebarProvider>
        {/* first Tab stop: keyboard users jump past the sidebar */}
        <a href="#main" className="sr-only z-50 rounded-md bg-background px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:ring-3 focus:ring-ring/50">
          Skip to content
        </a>
        <AppSidebar />
        {/* min-w-0 + overflow-hidden: wide content scrolls inside the page body, never the whole screen */}
        <SidebarInset id="main" tabIndex={-1} className="h-svh min-w-0 overflow-hidden outline-none">
          <Suspense fallback={<div className="p-4"><DelayedPageSkeleton /></div>}>
            <Outlet />
          </Suspense>
        </SidebarInset>
      </SidebarProvider>
    </SelectionProvider>
  )
}

export type Crumb = { label: string; to?: string }

/** Top bar for each page: sidebar toggle, breadcrumbs, theme toggle. */
/** `bare` skips the title row, for pages that draw their own header. */
export function Page({ crumbs, actions, children, bare, description }: { crumbs: Crumb[]; actions?: ReactNode; children: ReactNode; bare?: boolean; description?: ReactNode }) {
  const title = crumbs[crumbs.length - 1]?.label
  // the tab title names the page, so screen readers and the browser's tab list can tell pages apart
  useEffect(() => {
    if (typeof title === "string") document.title = `${title} · SRMS`
  }, [title])
  return (
    <>
      <header className="flex h-[55px] shrink-0 items-center gap-2 border-b px-4">
        {/* -ml-1.5 cancels the button padding so the icon lines up with the page text below */}
        <SidebarTrigger className="-ml-1.5" />
        <Separator orientation="vertical" className="mr-2 data-vertical:h-4 data-vertical:self-auto" />
        <Breadcrumb>
          <BreadcrumbList>
            {crumbs.map((c, i) => (
              <Fragment key={i}>
                {i > 0 && <BreadcrumbSeparator />}
                <BreadcrumbItem>
                  {c.to ? <BreadcrumbLink render={<Link to={c.to} />}>{c.label}</BreadcrumbLink> : <BreadcrumbPage>{c.label}</BreadcrumbPage>}
                </BreadcrumbItem>
              </Fragment>
            ))}
          </BreadcrumbList>
        </Breadcrumb>
        <div className="ml-auto flex items-center gap-2">
          <Search />
          <ThemeToggle />
        </div>
      </header>
      <NetworkBanner />
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-auto p-4">
        {bare ? (
          children
        ) : (
          <PageLoadGate>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-2xl font-semibold">{title}</h1>
                {description && <p className="text-muted-foreground">{description}</p>}
              </div>
              {actions}
            </div>
            {children}
          </PageLoadGate>
        )}
      </div>
    </>
  )
}

/** Runs a form submit with busy + error state; the handler gets the form's data. */
export function useSubmit(fn: (data: FormData) => Promise<void>) {
  const [busy, setBusy] = useState(false)
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setBusy(true)
    try {
      await fn(new FormData(e.currentTarget))
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, onSubmit }
}

export const ErrorText = ({ error }: { error: string | null | undefined }) =>
  error ? (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  ) : null

/** Form value as a string; empty text becomes null for optional fields. */
export const str = (d: FormData, k: string) => String(d.get(k) ?? "").trim()
export const optStr = (d: FormData, k: string) => str(d, k) || null

