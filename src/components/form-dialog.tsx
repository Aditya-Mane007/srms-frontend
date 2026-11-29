import { PencilIcon, SaveIcon, Trash2Icon, XIcon } from "lucide-react"
import { useEffect, useState, type ReactNode } from "react"
import { useBlocker } from "react-router"
import { useCan } from "@/access"
import { useSubmit } from "@/components/layout"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"

/** A button that opens a form in a dialog; closes when `onSave` resolves, shows its error otherwise. */
export function FormDialog({
  trigger,
  title,
  description,
  submitLabel = "Save",
  submitIcon = <SaveIcon />,
  onSave,
  children,
  open: openProp,
  onOpenChange,
  need,
}: {
  /** permission(s) needed; without them the dialog and its trigger don't render */
  need?: string[]
  /** omit when opened from elsewhere (e.g. a row menu) via `open` */
  trigger?: ReactNode
  title: string
  /** one line under the title: what this dialog does */
  description: ReactNode
  submitLabel?: string
  submitIcon?: ReactNode
  onSave: (data: FormData) => Promise<void>
  children: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [own, setOwn] = useState(false)
  const open = openProp ?? own
  const [dirty, setDirty] = useState(false)
  const [ask, setAsk] = useState(false)
  const setOpen = (o: boolean) => {
    if (o) setDirty(false)
    ;(onOpenChange ?? setOwn)(o)
  }
  const { busy, onSubmit } = useSubmit(async (d) => {
    await onSave(d)
    setDirty(false)
    setOpen(false)
  })
  // Cancel, X, Esc and clicking outside all close through here: ask first when something was typed
  const close = (o: boolean) => (!o && dirty ? setAsk(true) : setOpen(o))
  const can = useCan()
  if (need && !can(...need)) return null
  return (
    <Dialog open={open} onOpenChange={close}>
      {trigger && <DialogTrigger render={<Button variant="outline" />}>{trigger}</DialogTrigger>}
      <DialogContent className="flex max-h-[90svh] flex-col gap-0 sm:max-w-lg">
        <DialogHeader className="-mx-4 -mt-4 shrink-0 border-b p-4 pr-12">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {/* header and footer stay put; only the fields scroll */}
        <form onSubmit={onSubmit} onInput={() => setDirty(true)} onChange={() => setDirty(true)} className="flex min-h-0 flex-1 flex-col">
          <FieldGroup className="-mx-4 min-h-0 w-auto my-2 overflow-y-auto px-4 py-1">
            {children}
          </FieldGroup>
          <DialogFooter className="h-16 shrink-0 justify-center bg-transparent sm:items-center">
            <DialogClose render={<Button type="button" variant="outline" />}>
              <XIcon /> Cancel
            </DialogClose>
            <Button type="submit" disabled={busy}>
              {submitIcon} {busy ? "Saving…" : submitLabel}
            </Button>
          </DialogFooter>
        </form>
        <DiscardDialog open={ask} onKeep={() => setAsk(false)} onDiscard={() => (setAsk(false), setOpen(false))} />
      </DialogContent>
    </Dialog>
  )
}

/** "Discard changes?" before unsaved edits are lost. */
export function DiscardDialog({ open, onKeep, onDiscard }: { open: boolean; onKeep: () => void; onDiscard: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onKeep()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="-mx-4 -mt-4 border-b p-4 pr-12">
          <DialogTitle>Discard changes?</DialogTitle>
          <DialogDescription>You have unsaved changes. If you leave now, they won't be saved.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onKeep}><PencilIcon /> Keep editing</Button>
          <Button variant="destructive" onClick={onDiscard}><Trash2Icon /> Discard</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Asks before leaving the page (links, Back) or closing the tab while there are unsaved changes. */
export function LeaveGuard({ when }: { when: boolean }) {
  const blocker = useBlocker(when)
  useEffect(() => {
    if (!when) return
    const stop = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener("beforeunload", stop)
    return () => removeEventListener("beforeunload", stop)
  }, [when])
  return <DiscardDialog open={blocker.state === "blocked"} onKeep={() => blocker.reset?.()} onDiscard={() => blocker.proceed?.()} />
}

/** Yes/no question before an action; closes when `onConfirm` resolves, shows its error otherwise. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel,
  destructive,
  icon,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** when set, it goes in the header and `children` become the body */
  description?: string
  children: ReactNode
  confirmLabel: string
  destructive?: boolean
  icon?: ReactNode
  onConfirm: () => Promise<void>
}) {
  const { busy, onSubmit } = useSubmit(async () => {
    await onConfirm()
    onOpenChange(false)
  })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="-mx-4 -mt-4 border-b p-4 pr-12">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description ?? children}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          {description && <div className="text-sm">{children}</div>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}><XIcon /> Cancel</Button>
            <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={busy}>
              {icon} {busy ? "Working…" : confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
