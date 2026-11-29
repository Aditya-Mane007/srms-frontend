import { Loader2Icon } from "lucide-react"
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

/** Whole-content placeholder while a page's code or the session loads. */
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <p role="status" className="sr-only">Loading…</p>
      <Skeleton aria-hidden className="h-6 w-48" />
      <Skeleton aria-hidden className="h-9 w-full max-w-xs" />
      <Skeleton aria-hidden className="h-72 w-full" />
    </div>
  )
}

/** Full-screen brand mark while the session is checked: the same look on every route, never a form or a half-built app. */
export function Splash() {
  return (
    <div role="status" className="flex h-svh flex-col items-center justify-center gap-4">
      <div aria-hidden className="flex size-14 items-center justify-center rounded-2xl bg-primary text-lg font-semibold text-primary-foreground">SRMS</div>
      <Loader2Icon aria-hidden className="size-5 animate-spin text-muted-foreground" />
      <span className="sr-only">Checking your session…</span>
    </div>
  )
}
