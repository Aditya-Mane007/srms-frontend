import { isRouteErrorResponse, useRouteError } from "react-router"
import { CopyIcon, HomeIcon, RefreshCwIcon, TriangleAlertIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"

/** Route errorElement: a crash while a page renders or loads. `full` = outside the app layout (no sidebar). */
export function ErrorScreen({ full }: { full?: boolean }) {
  const e = useRouteError()
  const message = isRouteErrorResponse(e) ? `${e.status} ${e.statusText}` : e instanceof Error ? e.message : String(e)
  const copy = () =>
    navigator.clipboard
      .writeText(`${message}\nPage: ${location.href}\nTime: ${new Date().toISOString()}`)
      .then(() => toast.success("Error details copied"), () => toast.error("Couldn't copy. Select the text and copy it instead."))
  return (
    <div role="alert" className={`flex flex-col items-center gap-2 overflow-y-auto p-6 text-center *:first:mt-auto *:last:mb-auto ${full ? "h-svh" : "min-h-0 flex-1 py-16"}`}>
      <span className="mb-2 grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
        <TriangleAlertIcon className="size-6" aria-hidden />
      </span>
      <p className="text-lg font-medium">Something went wrong</p>
      <p className="max-w-sm text-sm text-muted-foreground">This page hit an unexpected error. Your saved data is safe. Try again, or go back to the dashboard.</p>
      <div className="mt-3 flex gap-2">
        <Button variant="outline" onClick={() => location.reload()}><RefreshCwIcon /> Try again</Button>
        <Button variant="outline" render={<a href="/" />}><HomeIcon /> Go to dashboard</Button>
      </div>
      <div className="mt-4 flex max-w-lg items-center gap-2 rounded-lg bg-muted px-3 py-2 text-left">
        <code className="min-w-0 flex-1 break-all text-xs text-muted-foreground">{message}</code>
        <Button variant="ghost" size="sm" onClick={copy}><CopyIcon /> Copy</Button>
      </div>
      {import.meta.env.DEV && e instanceof Error && e.stack && (
        <pre className="mt-2 max-h-48 max-w-2xl overflow-auto text-left text-xs text-muted-foreground">{e.stack}</pre>
      )}
    </div>
  )
}
