import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { useSearchParams } from "react-router"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, Columns3Icon, FilterXIcon, RefreshCwIcon, SearchIcon, SlidersHorizontalIcon } from "lucide-react"
import { must, type Schemas } from "@/api/client"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SkeletonRows, useReportLoading } from "@/components/skeletons"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

/** Active / inactive pill; the word carries the meaning, not the colour. */
export function StatusBadge({ active, off = "Inactive" }: { active: boolean; off?: string }) {
  return active ? (
    <Badge className="bg-green-500/10 text-green-700 dark:text-green-400">Active</Badge>
  ) : (
    <Badge variant="destructive">{off}</Badge>
  )
}

export type ListParams = { limit: number; offset: number; q?: string; status?: "active" | "inactive" }
type Meta = Schemas["ListMeta"]
/** card: where the column goes on a phone card. Default: "name" (or the first column) is the title, "status" the badge, the rest hidden. */
export type Column<T> = { key: string; label: string; cell: (r: T) => ReactNode; className?: string; card?: "title" | "sub" }

const SIZES = [10, 20, 50, 100]

function readHidden(id: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(`srms.cols.${id}`) ?? "[]")
  } catch {
    return []
  }
}

/**
 * Server-driven list table. Search, status filter, page and page size live in the URL
 * (`<id>_q`, `<id>_status`, `<id>_page`, `<id>_size`), so a reload or a shared link keeps them.
 * Hidden columns are a per-browser preference (localStorage).
 */
export function DataTable<T>({
  id,
  queryKey,
  fetch,
  columns,
  rowKey,
  actions,
  searchLabel = "Search",
  status,
  empty = "Nothing here yet.",
  height = "auto",
  toolbar,
  filters,
  compact = false,
  title,
}: {
  /** short and unique per page; prefixes the URL keys */
  id: string
  /** starts with the key mutations invalidate, e.g. ["sites", clientId] */
  queryKey: unknown[]
  fetch: (q: ListParams) => Promise<{ data?: { data: T[]; meta: Meta }; error?: unknown }>
  columns: Column<T>[]
  rowKey: (r: T) => string
  /** the last cell of each row (buttons); never hidden */
  actions?: (r: T) => ReactNode
  searchLabel?: string
  /** labels for the status filter; omit for lists without a status */
  status?: { active: string; inactive: string }
  /** text, or a headline + line; the toolbar's buttons (e.g. Add …) repeat under it as the next step */
  empty?: string | { title: string; text: string }
  /** "auto" grows with its rows; "fill" takes the parent's free height (flex-1) and scrolls the rows inside */
  height?: "auto" | "fill"
  /** extra buttons (e.g. Add …), shown just before Refresh */
  toolbar?: ReactNode
  /** extra dropdowns beside Status (e.g. State); on narrow phones they move into the Filters sheet with it */
  filters?: ReactNode
  /** small lists: no column picker, no pager (loads up to 100 rows), search sits beside Refresh */
  compact?: boolean
  /** compact only: heading shown on the left of the toolbar */
  title?: ReactNode
}) {
  const [sp, setSp] = useSearchParams()
  const k = (n: string) => `${id}_${n}`
  const q = sp.get(k("q")) ?? ""
  const st = sp.get(k("status")) as ListParams["status"] | null
  const size = SIZES.includes(Number(sp.get(k("size")))) ? Number(sp.get(k("size"))) : 100
  const pageNo = Math.max(1, Number(sp.get(k("page"))) || 1)

  /** Writes URL keys (empty = removed); any change other than the page goes back to page 1. */
  const set = (changes: Record<string, string | number | null>) =>
    setSp(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (!("page" in changes)) next.delete(k("page"))
        for (const [n, v] of Object.entries(changes)) {
          if (v === null || v === "" || (n === "page" && v === 1)) next.delete(k(n))
          else next.set(k(n), String(v))
        }
        return next
      },
      { replace: true },
    )

  // the box follows the URL at once; the request waits until typing pauses for 300 ms
  const [dq, setDq] = useState(q.trim())
  useEffect(() => {
    const t = setTimeout(() => setDq(q.trim()), 300)
    return () => clearTimeout(t)
  }, [q])
  const params: ListParams = { limit: compact ? 100 : size, offset: compact ? 0 : (pageNo - 1) * size, ...(dq && { q: dq }), ...(st && { status: st }) }
  const { data, isFetching, refetch } = useQuery({
    queryKey: [...queryKey, "list", params],
    queryFn: () => must(fetch(params)),
    placeholderData: keepPreviousData,
  })
  const rows = data?.data
  useReportLoading(!rows)
  const meta = data?.meta

  const [hidden, setHidden] = useState(() => readHidden(id))
  const toggle = (key: string) => {
    const next = hidden.includes(key) ? hidden.filter((h) => h !== key) : [...hidden, key]
    setHidden(next)
    try {
      localStorage.setItem(`srms.cols.${id}`, JSON.stringify(next))
    } catch {
      /* preference only */
    }
  }
  const shown = columns.filter((c) => !hidden.includes(c.key))
  const span = shown.length + (actions ? 1 : 0)
  const cardTitle = columns.find((c) => c.card === "title") ?? columns.find((c) => c.key === "name") ?? columns[0]
  const cardSubs = columns.filter((c) => c.card === "sub")
  const cardBadge = columns.find((c) => c.key === "status")
  const statusText = st ? status?.[st] : "All"

  const refresh = (cls = "") => (
    <Button variant="outline" size="icon" aria-label="Refresh" title="Refresh" className={cls} onClick={() => refetch()} disabled={isFetching}>
      <RefreshCwIcon className={isFetching ? "animate-spin" : ""} />
    </Button>
  )

  // Phones: how the dropdown row fits, measured from its natural width.
  // row = dropdowns + Refresh fit; split = only the dropdowns fit (they share the row, Refresh moves beside search);
  // sheet = not even the dropdowns fit (a Filters button opens them in a bottom sheet, Refresh at the far right).
  const hasFilters = !!status || !!filters
  const rowRef = useRef<HTMLDivElement>(null)
  const probeRef = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<"row" | "split" | "sheet">("split")
  useLayoutEffect(() => {
    const row = rowRef.current, probe = probeRef.current
    if (!row || !probe || compact || !hasFilters) return
    const fit = () => {
      const w = row.clientWidth, need = probe.offsetWidth
      setMode(need + 8 + 36 <= w ? "row" : need <= w ? "split" : "sheet")
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(row)
    ro.observe(probe)
    return () => ro.disconnect()
  }, [compact, hasFilters])
  const m = compact || !hasFilters ? "split" : mode

  const statusMenu = status && (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" className="justify-between" />}>
        {/* every label stacked in one cell: the button keeps the width of the longest, so it never jumps */}
        <span className="grid text-left">
          {["All", status.active, status.inactive].map((l) => (
            <span key={l} className={`col-start-1 row-start-1 ${l === statusText ? "" : "invisible"}`} aria-hidden={l !== statusText}>
              Status: {l}
            </span>
          ))}
        </span>
        <ChevronDownIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {([null, "active", "inactive"] as const).map((v) => (
          <DropdownMenuItem key={v ?? "all"} onClick={() => set({ status: v })}>
            <CheckIcon className={v === st ? "" : "invisible"} aria-hidden /> {v ? status[v] : "All"}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const search = (
    <div className={`flex items-center gap-2 ${compact ? "w-full md:w-56" : "w-full md:max-w-xs"}`}>
    <div className="relative flex-1">
      <SearchIcon aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        aria-label={searchLabel}
        placeholder={`${searchLabel}…`}
        className="pl-8"
        value={q}
        onChange={(e) => set({ q: e.target.value })}
      />
    </div>
    {m === "split" && refresh("md:hidden")}
    </div>
  )
  return (
    <div className={`flex flex-col gap-3 ${height === "fill" ? "tall:min-h-0 tall:flex-1" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {compact ? <div className="flex items-center gap-2">{title}</div> : search}
        <div ref={rowRef} className={`relative flex w-full items-center gap-2 md:w-auto ${compact ? "max-md:flex-wrap" : "flex-wrap"}`}>
          {hasFilters && (
            <div className={`flex items-center gap-2 ${m === "split" && !compact ? "max-md:flex-1 max-md:*:flex-1" : ""} ${m === "sheet" ? "max-md:hidden" : ""}`}>
              {statusMenu}
              {filters}
            </div>
          )}
          {m === "sheet" && (
            <Sheet>
              <SheetTrigger render={<Button variant="outline" className="md:hidden" />}>
                <SlidersHorizontalIcon /> Filters{st ? " · 1" : ""}
              </SheetTrigger>
              <SheetContent side="bottom">
                <SheetHeader>
                  <SheetTitle>Filters</SheetTitle>
                  <SheetDescription>Narrow down the list.</SheetDescription>
                </SheetHeader>
                <div className="flex flex-col gap-3 px-4 *:w-full">
                  {statusMenu}
                  {filters}
                </div>
                <SheetFooter>
                  {st && <Button variant="outline" onClick={() => set({ status: null })}><FilterXIcon /> Reset filters</Button>}
                  <SheetClose render={<Button />}><CheckIcon /> Done</SheetClose>
                </SheetFooter>
              </SheetContent>
            </Sheet>
          )}
          {compact && search}
          {!compact && <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" className="max-md:hidden" />}>
              <Columns3Icon /> Columns
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {columns.map((c) => (
                <DropdownMenuCheckboxItem
                  key={c.key}
                  checked={!hidden.includes(c.key)}
                  // keep at least one column
                  disabled={shown.length === 1 && !hidden.includes(c.key)}
                  onCheckedChange={() => toggle(c.key)}
                >
                  {c.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>}
          {toolbar}
          {/* always the last button; on phones beside the search box (split) or at the far right of this row */}
          {refresh(m === "split" ? "max-md:hidden" : "max-md:ml-auto")}
          {/* invisible copy at natural width, measured to pick the phone layout */}
          {!compact && hasFilters && (
            <div ref={probeRef} aria-hidden inert className="pointer-events-none invisible absolute top-0 left-0 flex w-max items-center gap-2 md:hidden">
              {statusMenu}
              {filters}
              {toolbar}
            </div>
          )}
        </div>
      </div>


      <div className={`rounded-lg border max-md:hidden ${height === "fill" ? "overflow-hidden tall:min-h-0 tall:flex-1 tall:[&>[data-slot=table-container]]:h-full tall:[&>[data-slot=table-container]]:overflow-auto" : "overflow-hidden"}`}>
        <Table>
          {/* sticky inside the scrolling table container; opaque so rows don't show through, inset line because collapsed borders don't stick */}
          <TableHeader className="sticky top-0 z-10 bg-muted [&_th]:shadow-[inset_0_-1px_0_var(--border)]">
            <TableRow>
              {shown.map((c) => (
                <TableHead key={c.key} className={c.className}>{c.label}</TableHead>
              ))}
              {actions && <TableHead><span className="sr-only">Actions</span></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody aria-busy={isFetching} className={height === "fill" ? "[&_tr:last-child]:border-b" : undefined}>
            {!rows ? (
              <SkeletonRows cols={span} />
            ) : rows.length ? (
              rows.map((r) => (
                <TableRow key={rowKey(r)}>
                  {shown.map((c) => (
                    <TableCell key={c.key} className={c.className}>{c.cell(r)}</TableCell>
                  ))}
                  {actions && <TableCell>{actions(r)}</TableCell>}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={span} className="h-16 text-center text-muted-foreground whitespace-normal">
                  {q || st ? (
                    <>
                      No matches.{" "}
                      <Button variant="link" className="h-auto p-0" onClick={() => set({ q: null, status: null })}>Clear search</Button>
                    </>
                  ) : typeof empty === "string" ? (
                    empty
                  ) : (
                    <div className="flex flex-col items-center gap-1 py-6">
                      <span className="font-medium text-foreground">{empty.title}</span>
                      <span>{empty.text}</span>
                      {toolbar && <div className="mt-3 flex gap-2">{toolbar}</div>}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className={`flex flex-col gap-2 md:hidden ${height === "fill" ? "tall:min-h-0 tall:flex-1 tall:overflow-y-auto" : ""}`} aria-busy={isFetching}>
        {!rows ? (
          <SkeletonRows cols={1} />
        ) : rows.length ? (
          rows.map((r) => (
            <div key={rowKey(r)} className="rounded-lg border px-3 py-2.5 text-sm">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1 truncate font-medium">{cardTitle.cell(r)}</div>
                {cardBadge?.cell(r)}
                {actions?.(r)}
              </div>
              {cardSubs.length > 0 && (
                <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                  {cardSubs.map((c, i) => (
                    <Fragment key={c.key}>
                      {i > 0 && <span aria-hidden>·</span>}
                      <span>{c.cell(r)}</span>
                    </Fragment>
                  ))}
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="rounded-lg border px-3 py-6 text-center text-sm text-muted-foreground">
            {q || st ? (
              <>
                No matches.{" "}
                <Button variant="link" className="h-auto p-0" onClick={() => set({ q: null, status: null })}>Clear search</Button>
              </>
            ) : typeof empty === "string" ? empty : (
              <div className="flex flex-col items-center gap-1">
                <span className="font-medium text-foreground">{empty.title}</span>
                <span>{empty.text}</span>
                {toolbar && <div className="mt-3 flex gap-2">{toolbar}</div>}
              </div>
            )}
          </div>
        )}
      </div>

      {meta && !compact && <Pager meta={meta} size={size} onPage={(p) => set({ page: p })} onSize={(s) => set({ size: s === 100 ? null : s })} />}
    </div>
  )
}

function Pager({ meta, size, onPage, onSize }: { meta: Meta; size: number; onPage: (p: number) => void; onSize: (s: number) => void }) {
  const p = meta.page
  const pages = Math.max(1, meta.total_pages)
  const from = meta.total_items ? meta.offset + 1 : 0
  const to = Math.min(meta.offset + meta.limit, meta.total_items)
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <div className="flex items-center gap-2 text-muted-foreground max-md:hidden">
        <span aria-hidden>Rows per page</span>
        <Select items={SIZES.map((s) => ({ value: String(s), label: String(s) }))} value={String(size)} onValueChange={(v) => onSize(Number(v))}>
          <SelectTrigger size="sm" aria-label="Rows per page" className="w-18">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SIZES.map((s) => (
              <SelectItem key={s} value={String(s)}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span aria-live="polite">
          {from}–{to} of {meta.total_items}
        </span>
      </div>
      <nav aria-label="Pages" className="flex items-center gap-1 max-md:w-full max-md:justify-between">
        <Button variant="ghost" size="sm" disabled={!meta.has_previous_page} onClick={() => onPage(p - 1)}>
          <ChevronLeftIcon /> <span className="max-md:sr-only">Previous</span>
        </Button>
        <span className="text-muted-foreground md:hidden" aria-live="polite">
          {from}–{to} of {meta.total_items} · Page {p} of {pages}
        </span>
        {Array.from({ length: pages }, (_, i) => i + 1)
          .filter((i) => i === 1 || i === pages || Math.abs(i - p) <= 1)
          .map((i, n, arr) => (
            <span key={i} className="flex items-center gap-1 max-md:hidden">
              {n > 0 && i - arr[n - 1] > 1 && <span aria-hidden className="px-1 text-muted-foreground">…</span>}
              <Button
                variant={i === p ? "outline" : "ghost"}
                size="icon-sm"
                aria-current={i === p ? "page" : undefined}
                aria-label={`Page ${i}`}
                onClick={() => onPage(i)}
              >
                {i}
              </Button>
            </span>
          ))}
        <Button variant="ghost" size="sm" disabled={!meta.has_next_page} onClick={() => onPage(p + 1)}>
          <span className="max-md:sr-only">Next</span> <ChevronRightIcon />
        </Button>
      </nav>
    </div>
  )
}
