import { useEffect } from "react"
import { PowerIcon, PowerOffIcon, Undo2Icon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"

const UNDO_MS = 8000

/**
 * Deactivate / activate at once, then an 8 s toast with Undo and a draining bar.
 * Only for changes that are safe to reverse (history is kept); deletes still confirm first.
 */
export async function toggleWithUndo({
  name,
  active,
  patch,
  refresh,
}: {
  name: string
  /** the state before the click */
  active: boolean
  patch: (active: boolean) => Promise<unknown>
  refresh: () => Promise<unknown>
}) {
  try {
    await patch(!active)
    await refresh()
  } catch (e) {
    toast.error((e as Error).message)
    return
  }
  const id = toast.custom(
    (t) => (
      <UndoToast
        text={`${name} ${active ? "deactivated" : "activated"}`}
        off={active}
        onUndo={async () => {
          toast.dismiss(t)
          try {
            await patch(active)
            await refresh()
            toast.success(`${name} ${active ? "activated" : "deactivated"} again`)
          } catch (e) {
            toast.error((e as Error).message)
          }
        }}
      />
    ),
    // the shared toast class adds right padding for the X; without it this card lines up with the other toasts
    { duration: UNDO_MS, className: "!p-0" },
  )
  return id
}

function UndoToast({ text, off, onUndo }: { text: string; off: boolean; onUndo: () => void }) {
  return (
    <div className="w-full overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-lg">
      <div className="flex items-center gap-3 px-4 py-3 text-sm">
        {off ? (
          <PowerOffIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
        ) : (
          <PowerIcon aria-hidden className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        )}
        <span className="min-w-0 flex-1" role="status">{text}</span>
        <Button size="sm" onClick={onUndo}>
          <Undo2Icon /> Undo
        </Button>
      </div>
      {/* drains over the toast's life so you can see how long Undo lasts */}
      <div className="h-[3px] bg-border">
        <div className="h-full origin-left bg-primary motion-safe:animate-[drain_8s_linear_forwards]" />
      </div>
    </div>
  )
}

/** Drop-in for a row menu's "toggle" state: when `run` turns true it clears the state and flips with Undo. */
export function UndoToggle({ run, clear, ...o }: Parameters<typeof toggleWithUndo>[0] & { run: boolean; clear: () => void }) {
  useEffect(() => {
    if (!run) return
    clear()
    void toggleWithUndo(o)
    // only the click matters; the other props are read at that moment
  }, [run]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
