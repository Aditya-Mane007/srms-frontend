import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { LoaderIcon, PenLineIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { api, must, send } from "@/api/client"
import { useCan } from "@/access"
import { Ago } from "@/components/ago"
import { FileUpload } from "@/components/file-upload"
import { ConfirmDialog } from "@/components/form-dialog"
import { ErrorText } from "@/components/layout"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

const MAX = 2 * 1024 * 1024

/** Why a signature file can't be uploaded, or null (the backend checks the contents). */
export function signatureProblem(f: { name: string; size: number }): string | null {
  if (!/\.(png|jpe?g)$/i.test(f.name)) return "Choose a PNG or JPG image."
  if (f.size > MAX) return "The signature must be 2 MB or smaller."
  return null
}

/** The company's signature, or null when none is uploaded (404). */
export function useSignature(companyId: string) {
  return useQuery({
    queryKey: ["signature", companyId],
    queryFn: async () => {
      const r = await api.GET("/companies/{id}/signature", { params: { path: { id: companyId } } })
      return r.response.status === 404 ? null : must(Promise.resolve(r))
    },
  })
}

/** Company page card: the authorised signatory's signature, printed on every register of the company. */
export function SignatureCard({ companyId }: { companyId: string }) {
  const qc = useQueryClient()
  const can = useCan()
  const { data: sig, isPending } = useSignature(companyId)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [removing, setRemoving] = useState(false)
  const key = ["signature", companyId]

  const upload = async (f: File) => {
    const why = signatureProblem(f)
    setProblem(why)
    if (why) return
    setBusy(true)
    try {
      await send(`/companies/${companyId}/signature`, { method: "PUT", headers: { "Content-Type": f.type || "application/octet-stream" }, body: f })
      await qc.invalidateQueries({ queryKey: key })
      toast.success("Signature uploaded")
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="sig-h" className="flex flex-col gap-3 rounded-xl border bg-muted/30 p-4">
      <div>
        <h2 id="sig-h" className="flex items-center gap-2 font-semibold"><PenLineIcon className="size-4" aria-hidden /> Authorised signatory</h2>
        <p className="text-xs text-muted-foreground">Printed on Form 11, T, T2, XIII and the Word registers.</p>
      </div>
      {isPending ? (
        <Skeleton className="h-24" />
      ) : sig ? (
        <>
          {/* white like the printed page, so a transparent PNG previews as it prints */}
          <div className="flex h-24 items-center justify-center rounded-lg border bg-white p-2">
            <img src={sig.dataUrl} alt="Authorised signatory's signature" className="max-h-full max-w-full object-contain" />
          </div>
          <p className="text-xs text-muted-foreground">
            Uploaded <Ago iso={sig.uploadedAt} />{sig.uploadedBy && ` by ${sig.uploadedBy}`}
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">No signature yet. Registers print without one.</p>
      )}
      {can("companies:update") && (
        <>
          {busy ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderIcon className="size-4 animate-spin" aria-hidden /> Uploading…</p>
          ) : (
            <FileUpload accept=".png,.jpg,.jpeg,image/png,image/jpeg" label={sig ? "Replace signature" : "Upload signature"} hint="PNG or JPG, up to 2 MB" onFile={upload} />
          )}
          <ErrorText error={problem} />
          {sig && (
            <Button variant="outline" className="self-start" onClick={() => setRemoving(true)} disabled={busy}>
              <Trash2Icon /> Remove
            </Button>
          )}
          <ConfirmDialog
            open={removing}
            onOpenChange={setRemoving}
            title="Remove the signature?"
            description="Registers generated after this print without a signature."
            confirmLabel="Remove signature"
            destructive
            icon={<Trash2Icon />}
            onConfirm={async () => {
              await send(`/companies/${companyId}/signature`, { method: "DELETE" })
              await qc.invalidateQueries({ queryKey: key })
              toast.success("Signature removed")
            }}
          >
            Registers already generated keep the signature they were made with.
          </ConfirmDialog>
        </>
      )}
    </section>
  )
}
