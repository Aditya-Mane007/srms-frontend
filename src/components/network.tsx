import { useEffect, useState, useSyncExternalStore } from "react"
import { RefreshCwIcon, WifiIcon, WifiOffIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

const subscribe = (fn: () => void) => {
  window.addEventListener("online", fn)
  window.addEventListener("offline", fn)
  return () => {
    window.removeEventListener("online", fn)
    window.removeEventListener("offline", fn)
  }
}
/** The browser's own online/offline signal. */
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine)

/** Amber bar while offline; turns blue "Back online" for 3 s when the connection returns. */
export function NetworkBanner() {
  const online = useOnline()
  const [back, setBack] = useState(false)
  const [wasOffline, setWasOffline] = useState(!online)
  // adjust state during render when the signal flips (no effect needed for this part)
  if (!online && !wasOffline) setWasOffline(true)
  if (online && wasOffline) {
    setWasOffline(false)
    setBack(true)
  }
  useEffect(() => {
    if (!back) return
    const t = setTimeout(() => setBack(false), 3000)
    return () => clearTimeout(t)
  }, [back])

  if (online && !back) return null
  return (
    <div
      role="status"
      className={`flex shrink-0 items-center gap-2 px-4 py-2 text-sm animate-in slide-in-from-top-2 ${
        online ? "bg-accent text-accent-foreground" : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
      }`}
    >
      {online ? <WifiIcon aria-hidden className="size-4 shrink-0" /> : <WifiOffIcon aria-hidden className="size-4 shrink-0" />}
      {online ? (
        <span>
          <span className="font-medium">Back online.</span> Saving and uploads work again.
        </span>
      ) : (
        <span>
          <span className="font-medium">You're offline.</span> You can keep reading; saving and uploads will work again once you're back.
        </span>
      )}
    </div>
  )
}

/** Full screen when the app opens without a connection: the session is kept, not signed out. */
export function OfflineScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="status" className="flex h-svh flex-col items-center justify-center gap-2 p-6 text-center">
      <div aria-hidden className="mb-2 flex size-14 items-center justify-center rounded-2xl bg-primary text-lg font-semibold text-primary-foreground">SRMS</div>
      <p className="font-medium">You're offline</p>
      <p className="text-sm text-muted-foreground">Check your internet connection. We'll reconnect on our own.</p>
      <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>
        <RefreshCwIcon /> Try again
      </Button>
    </div>
  )
}
