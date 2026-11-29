import { useState } from "react"
import { LoaderIcon, UploadIcon } from "lucide-react"

/**
 * File picker in two sizes: "input" where space is tight, "dropzone" (drag and drop or click) where there's room.
 * Calls `onFile` with the chosen file; the input is cleared so the same file can be picked again.
 */
export function FileUpload({
  accept,
  label,
  hint,
  onFile,
  size = "dropzone",
}: {
  accept: string
  label: string
  /** dropzone only: small line under the label, e.g. "Excel .xlsx, up to 20 MB" */
  hint?: string
  onFile: (f: File) => void
  size?: "input" | "dropzone"
}) {
  const [over, setOver] = useState(false)
  const input = (
    <input
      type="file"
      accept={accept}
      className="sr-only"
      onChange={(e) => {
        const f = e.target.files?.[0]
        e.target.value = ""
        if (f) onFile(f)
      }}
    />
  )
  if (size === "input")
    return (
      <label className="relative flex w-fit cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm focus-within:ring-3 focus-within:ring-ring/50">
        <UploadIcon className="size-4" aria-hidden />
        {label}
        {input}
      </label>
    )
  return (
    <label
      className={`relative flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-8 text-center text-sm transition-colors focus-within:ring-3 focus-within:ring-ring/50 hover:bg-muted/50 ${over ? "border-primary bg-primary/5" : ""}`}
      onDragOver={(e) => (e.preventDefault(), setOver(true))}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const f = e.dataTransfer.files[0]
        if (f) onFile(f)
      }}
    >
      <span className="grid size-10 place-items-center rounded-full bg-muted">
        <UploadIcon className="size-5" aria-hidden />
      </span>
      <span className="font-medium">{label}</span>
      <span className="text-muted-foreground">Drag and drop here, or click to browse{hint && ` · ${hint}`}</span>
      {input}
    </label>
  )
}

const mb = (b: number) => (b / 1048576).toFixed(1)

/** Upload bar: "Uploading 3.2 of 8.4 MB · 38%", then "Checking the file…" while the server reads it. */
export function UploadProgress({ name, sent, total }: { name: string; sent: number; total: number }) {
  const pct = total ? Math.round((sent / total) * 100) : 0
  return (
    <div role="status" className="flex flex-col gap-1.5 text-sm">
      <span className="break-all">{name}</span>
      <div role="progressbar" aria-label={`Uploading ${name}`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${pct}%` }} />
      </div>
      <span className="flex items-center gap-1.5 text-muted-foreground">
        {total && sent >= total ? (
          <><LoaderIcon className="size-4 animate-spin" aria-hidden /> Checking the file…</>
        ) : (
          `Uploading ${mb(sent)} of ${mb(total)} MB · ${pct}%`
        )}
      </span>
    </div>
  )
}
