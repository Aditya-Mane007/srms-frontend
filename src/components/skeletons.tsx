import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { profileGrid } from "@/components/profile"
import { Skeleton } from "@/components/ui/skeleton"
import { TableCell, TableRow } from "@/components/ui/table"

const WIDTHS = ["w-3/4", "w-1/2", "w-2/3", "w-5/6", "w-2/5"]

/** Placeholder table rows while a list loads. */
export function SkeletonRows({ cols, rows = 5 }: { cols: number; rows?: number }) {
  return (
    <>
      <TableRow className="sr-only">
        <TableCell role="status">Loading…</TableCell>
      </TableRow>
      {Array.from({ length: rows }, (_, r) => (
        <TableRow key={r} aria-hidden>
          {Array.from({ length: cols }, (_, c) => (
            <TableCell key={c}>
              <Skeleton className={`h-4 ${WIDTHS[(r + c) % WIDTHS.length]}`} />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  )
}

/** Detail page placeholder: banner, information panel and a tab area, matching the loaded layout. */
export function ProfileSkeleton() {
  return (
    <>
      <p role="status" className="sr-only">Loading…</p>
      <div aria-hidden className="shrink-0 overflow-hidden rounded-xl border">
        <Skeleton className="h-14 rounded-none" />
        <div className="flex items-center gap-4 px-4 pb-3">
          <Skeleton className="-mt-8 size-16 rounded-2xl border-4 border-background" />
          <Skeleton className="h-7 w-56" />
        </div>
      </div>
      <div aria-hidden className={profileGrid}>
        <div className="flex flex-col gap-4 rounded-xl border bg-muted/30 p-4">
          <Skeleton className="h-5 w-28" />
          {WIDTHS.map((w, i) => (
            <div key={i} className="flex flex-col gap-1.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className={`h-4 ${w}`} />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-9 w-72" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    </>
  )
}

const SHOW_AFTER_MS = 300
const SHOW_AT_LEAST_MS = 400

/**
 * Calm loading: nothing for the first 300 ms (fast loads never flash a skeleton),
 * and once the skeleton shows it stays at least 400 ms so it never blinks.
 */
export function useCalmLoading(loading: boolean): "wait" | "skeleton" | "ready" {
  // a skeleton that just left (page code finished loading) carries on instead of blinking off and on
  const handOver = loading && skeletonsOnScreen > 0
  const [phase, setPhase] = useState<"wait" | "skeleton" | "ready">(handOver ? "skeleton" : loading ? "wait" : "ready")
  const [shownAt, setShownAt] = useState(() => (handOver ? skeletonShownAt : 0))
  useEffect(() => {
    if (loading) {
      if (phase !== "ready") {
        if (phase === "skeleton") return
        const t = setTimeout(() => (setPhase("skeleton"), setShownAt(Date.now())), SHOW_AFTER_MS)
        return () => clearTimeout(t)
      }
      return
    }
    if (phase === "skeleton") {
      const t = setTimeout(() => setPhase("ready"), Math.max(0, shownAt + SHOW_AT_LEAST_MS - Date.now()))
      return () => clearTimeout(t)
    }
    setPhase("ready")
  }, [loading, phase, shownAt])
  return phase
}

/** Suspense fallback: the page skeleton, but only if the code takes longer than 300 ms. */
export function DelayedPageSkeleton() {
  return useCalmLoading(true) === "skeleton" ? <PageSkeleton /> : null
}

// a page's tables report their first load here, so the page shows one whole skeleton instead of half a UI
const LoadingReport = createContext<((delta: 1 | -1) => void) | null>(null)

export function useReportLoading(loading: boolean) {
  const report = useContext(LoadingReport)
  useEffect(() => {
    if (!report || !loading) return
    report(1)
    return () => report(-1)
  }, [report, loading])
}

/** Wraps page content: whole-page skeleton while any table inside makes its first load, then fades the page in. */
export function PageLoadGate({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0)
  const [report] = useState(() => (d: 1 | -1) => setCount((c) => c + d))
  const phase = useCalmLoading(count > 0)
  return (
    <LoadingReport.Provider value={report}>
      {phase === "skeleton" && <PageSkeleton />}
      {/* kept mounted while hidden so the queries keep running */}
      <div className={phase === "ready" ? "contents *:motion-safe:animate-in *:motion-safe:fade-in *:motion-safe:duration-150" : "hidden"}>{children}</div>
    </LoadingReport.Provider>
  )
}

/** Whole-content placeholder while a page's code or its tables load: title, toolbar and a table. */
// read while the next page renders, before the outgoing skeleton unmounts
let skeletonShownAt = 0
let skeletonsOnScreen = 0

export function PageSkeleton() {
  useEffect(() => {
    if (!skeletonsOnScreen++) skeletonShownAt = Date.now()
    return () => void skeletonsOnScreen--
  }, [])
  return (
    <div className="flex flex-col gap-6">
      <p role="status" className="sr-only">Loading…</p>
      <div aria-hidden className="flex flex-col gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div aria-hidden className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-full md:max-w-xs" />
          <Skeleton className="h-9 w-24 shrink-0 max-md:hidden" />
          <Skeleton className="ml-auto size-9 shrink-0" />
        </div>
        <div className="overflow-hidden rounded-lg border">
          <Skeleton className="h-10 rounded-none" />
          {Array.from({ length: 8 }, (_, r) => (
            <div key={r} className="flex gap-6 border-t px-3 py-3">
              {[0, 1, 2].map((c) => (
                <Skeleton key={c} className={`h-4 flex-1 ${c === 2 ? "max-md:hidden" : ""}`} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Full-screen brand mark while the session is checked: the same look on every route, never a form or a half-built app. */
export function Splash() {
  return (
    <div role="status" className="flex h-svh flex-col items-center justify-center gap-4">
      <div aria-hidden className="flex size-14 items-center justify-center rounded-2xl bg-primary text-lg font-semibold text-primary-foreground">SRMS</div>
      <p className="animate-pulse text-sm text-muted-foreground">Getting your workspace ready…</p>
    </div>
  )
}
