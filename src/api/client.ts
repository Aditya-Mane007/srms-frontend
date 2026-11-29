import createClient from "openapi-fetch"
import type { components, paths } from "./schema"

export type Schemas = components["schemas"]

const BASE = import.meta.env.VITE_API_URL ?? "/api"

// Kept in memory only (never localStorage) so page scripts can't read it from storage.
let accessToken: string | null = null
export const setAccessToken = (t: string | null) => {
  accessToken = t
}

let refreshing: Promise<boolean | null> | null = null
/** One shared refresh: concurrent 401s wait on the same call. */
/** true: new token; false: the session is over; null: the API could not be reached (offline). */
export function refresh(): Promise<boolean | null> {
  refreshing ??= fetch(`${BASE}/auth/refresh`, { method: "POST", credentials: "include" })
    .then(async (r) => {
      setAccessToken(r.ok ? ((await r.json()) as Schemas["AccessToken"]).accessToken : null)
      if (r.ok) onAccessChanged()
      return r.ok
    })
    .catch(() => null)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

let onAccessChanged = () => {}
/** Called after a token refresh or a 403, so the permissions cache refetches. */
export const setOnAccessChanged = (fn: () => void) => {
  onAccessChanged = fn
}

let onSignedOut = () => {}
export const setOnSignedOut = (fn: () => void) => {
  onSignedOut = fn
}

/** Bytes sent so far of the request body; total is 0 when unknown. */
export type Progress = (sent: number, total: number) => void

// fetch can't report upload progress, so bodies that need it go through XMLHttpRequest
async function xhr(req: Request, onProgress: Progress): Promise<Response> {
  const body = await req.blob()
  return new Promise((ok, fail) => {
    const x = new XMLHttpRequest()
    x.open(req.method, req.url)
    x.withCredentials = true
    x.responseType = "blob"
    req.headers.forEach((v, k) => x.setRequestHeader(k, v))
    x.upload.onprogress = (e) => onProgress(e.loaded, e.lengthComputable ? e.total : 0)
    x.onload = () => {
      const headers = new Headers()
      for (const line of x.getAllResponseHeaders().trim().split(/\r?\n/)) {
        const i = line.indexOf(":")
        if (i > 0) headers.append(line.slice(0, i).trim(), line.slice(i + 1).trim())
      }
      ok(new Response([101, 204, 205, 304].includes(x.status) ? null : x.response, { status: x.status, headers }))
    }
    x.onerror = () => fail(new TypeError("Failed to fetch"))
    x.send(body)
  })
}

export async function authFetch(input: Request, onProgress?: Progress): Promise<Response> {
  const retry = input.clone()
  const send = (req: Request) => {
    if (accessToken) req.headers.set("Authorization", `Bearer ${accessToken}`)
    return onProgress ? xhr(req, onProgress) : fetch(req, { credentials: "include" })
  }
  const res = await send(input)
  if (res.status === 403) onAccessChanged()
  if (res.status !== 401 || new URL(input.url).pathname.includes("/auth/")) return res
  const ok = await refresh()
  if (ok) return send(retry)
  if (ok === false) onSignedOut()
  return res
}

export const api = createClient<paths>({ baseUrl: BASE, fetch: authFetch })

/** Signed-in fetch for raw file bodies (uploads, ZIP downloads); throws the API's error message. */
export async function send(path: string, init?: RequestInit, onProgress?: Progress): Promise<Response> {
  const res = await authFetch(new Request(BASE + path, init), onProgress)
  if (!res.ok) {
    const body = await res.json().catch(() => undefined)
    // keeps the error body so callers can read `error.details` (e.g. an issue file)
    throw Object.assign(new Error(errorMessage(body)), { body })
  }
  return res
}

/** The backend's `{ error: { message } }`, or a fallback. */
export function errorMessage(err: unknown): string {
  const e = err as { error?: { message?: string } } | undefined
  return e?.error?.message ?? "Something went wrong. Please try again."
}

/** Throws the API error so TanStack Query / forms can show it. */
export async function must<T>(p: Promise<{ data?: T; error?: unknown }>): Promise<T> {
  const { data, error } = await p
  if (error !== undefined) throw new Error(errorMessage(error))
  return data as T
}
