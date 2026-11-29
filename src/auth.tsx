import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { api, must, refresh, setAccessToken, setOnAccessChanged, setOnSignedOut, type Schemas } from "@/api/client"

type Auth =
  | { status: "loading" }
  | { status: "out" }
  | { status: "offline" }
  | { status: "in"; me: Schemas["Me"] }

// "this browser was signed in" (no token, just a flag): decides splash vs. login form before the session check answers
const HINT = "srms.signedIn"
const hint = (on?: boolean) => {
  try {
    if (on === undefined) return localStorage.getItem(HINT) === "1"
    if (on) localStorage.setItem(HINT, "1")
    else localStorage.removeItem(HINT)
  } catch {
    /* storage blocked: always show the splash */
  }
  return true
}

const Ctx = createContext<{
  auth: Auth
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  restore: () => void
} | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<Auth>(() => (hint() || !navigator.onLine ? { status: "loading" } : { status: "out" }))
  const qc = useQueryClient()

  const loadMe = useCallback(async () => {
    const me = await must(api.GET("/me"))
    hint(true)
    setAuth({ status: "in", me })
  }, [])

  const signOut = useCallback(() => {
    setAccessToken(null)
    hint(false)
    qc.clear()
    setAuth({ status: "out" })
  }, [qc])

  useEffect(() => {
    setOnSignedOut(signOut)
    // PERMISSIONS_STALE is a 401: the shared refresh runs, then this refetches permissions
    setOnAccessChanged(() => void qc.invalidateQueries({ queryKey: ["me", "permissions"] }))
  }, [qc, signOut])

  // restore the session from the httpOnly refresh cookie; unreachable API keeps it and waits
  const restore = useCallback(() => {
    refresh().then((ok) => (ok ? loadMe().catch(signOut) : ok === null ? setAuth({ status: "offline" }) : signOut()))
  }, [loadMe, signOut])
  useEffect(restore, [restore])
  useEffect(() => {
    if (auth.status !== "offline") return
    window.addEventListener("online", restore)
    return () => window.removeEventListener("online", restore)
  }, [auth.status, restore])

  const login = useCallback(
    async (email: string, password: string) => {
      const { accessToken } = await must(api.POST("/auth/login", { body: { email, password } }))
      setAccessToken(accessToken)
      await loadMe()
    },
    [loadMe],
  )

  const logout = useCallback(async () => {
    await api.POST("/auth/logout").catch(() => {})
    signOut()
  }, [signOut])

  return <Ctx.Provider value={{ auth, login, logout, restore }}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error("useAuth outside AuthProvider")
  return v
}
