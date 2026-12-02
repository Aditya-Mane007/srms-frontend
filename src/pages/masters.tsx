import { useState, type ReactNode } from "react"
import { useParams } from "react-router"
import { useQueryClient } from "@tanstack/react-query"
import { MoreHorizontalIcon, PencilIcon, PlusIcon, PowerIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { api, must, type Schemas } from "@/api/client"
import { useCan } from "@/access"
import { useCompany, useSkillCategories } from "@/data"
import { DataTable, StatusBadge } from "@/components/data-table"
import { ConfirmDialog, FormDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { DateField, SelectField, TextField } from "@/components/fields"
import { Page, str } from "@/components/layout"

/** Backend dates are YYYY-MM-DD (or ISO); registers show DD-MM-YYYY. */
const ddmmyyyy = (d: string) => d.slice(0, 10).split("-").reverse().join("-")

function CategorySelect({ companyId, value }: { companyId: string; value?: string }) {
  const { data: cats = [] } = useSkillCategories(companyId)
  return (
    <SelectField
      id="skillCategoryId"
      name="skillCategoryId"
      label="Skill category"
      required
      placeholder="Choose a category"
      items={cats.filter((c) => c.active || c.id === value).map((c) => ({ value: c.id, label: c.name }))}
      defaultValue={value}
    />
  )
}

type Cat = Schemas["SkillCategory"]
type Wage = Schemas["MinimumWageRow"]
type Desig = Schemas["DesignationSkill"]

const wageBody = (d: FormData) => ({
  validFrom: str(d, "validFrom"),
  validTo: str(d, "validTo"),
  basic: str(d, "basic"),
  vda: str(d, "vda"),
  // total is basic + VDA; the backend checks it
  total: (Number(str(d, "basic")) + Number(str(d, "vda"))).toFixed(2),
  overtimePerHour: str(d, "overtimePerHour"),
})

function WageFields({ w }: { w?: Wage }) {
  return (
    <>
      <DateField name="validFrom" label="Valid from" required defaultValue={w?.validFrom} />
      <DateField name="validTo" label="Valid to" required defaultValue={w?.validTo} />
      <TextField name="basic" label="Basic (₹/month)" required inputMode="decimal" pattern="\d+(\.\d+)?" defaultValue={w?.basic} />
      <TextField name="vda" label="VDA (₹/month)" required inputMode="decimal" pattern="\d+(\.\d+)?" defaultValue={w?.vda} hint="Total = Basic + VDA, worked out for you." />
      <TextField name="overtimePerHour" label="Overtime (₹/hour)" required inputMode="decimal" pattern="\d+(\.\d+)?" defaultValue={w?.overtimePerHour} />
    </>
  )
}

type Act = "edit" | "toggle" | "delete" | null

/** Row menu: icon-only trigger (tight column), icon + text items; only with companies:update. */
function RowMenu({ label, set, toggle }: { label: string; set: (a: Act) => void; toggle?: boolean }) {
  if (!useCan()("companies:update")) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${label}`} />}>
        <MoreHorizontalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => set("edit")}><PencilIcon aria-hidden /> Edit</DropdownMenuItem>
        {toggle !== undefined && (
          <DropdownMenuItem onClick={() => set("toggle")}><PowerIcon aria-hidden /> {toggle ? "Deactivate" : "Activate"}</DropdownMenuItem>
        )}
        <DropdownMenuItem variant="destructive" onClick={() => set("delete")}><Trash2Icon aria-hidden /> Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function DeleteDialog({ open, set, name, what, onDelete }: { open: boolean; set: (a: Act) => void; name: string; what: ReactNode; onDelete: () => Promise<void> }) {
  return (
    <ConfirmDialog open={open} onOpenChange={(o) => !o && set(null)} title={`Delete ${name}?`} confirmLabel="Delete" destructive icon={<Trash2Icon />} onConfirm={onDelete}>
      {what}
    </ConfirmDialog>
  )
}

function CatActions({ c, companyId }: { c: Cat; companyId: string }) {
  const qc = useQueryClient()
  const [a, set] = useState<Act>(null)
  const p = { params: { path: { id: companyId, catId: c.id } } }
  const done = (msg: string) => (qc.invalidateQueries({ queryKey: ["skill-categories", companyId] }), toast.success(msg))
  return (
    <>
      <RowMenu label={c.name} set={set} toggle={c.active} />
      <FormDialog
        open={a === "edit"}
        onOpenChange={(o) => !o && set(null)}
        title={`Edit ${c.code}`}
        description="Update the category's name and order. The code can't change."
        onSave={async (d) => {
          await must(api.PATCH("/companies/{id}/skill-categories/{catId}", { ...p, body: { name: str(d, "name"), sortOrder: Number(str(d, "sortOrder") || 0) } }))
          done("Category saved")
        }}
      >
        <TextField name="name" label="Name" required maxLength={500} defaultValue={c.name} />
        <TextField name="sortOrder" label="Sort order" type="number" step={1} defaultValue={String(c.sortOrder)} />
      </FormDialog>
      <ConfirmDialog
        open={a === "toggle"}
        onOpenChange={(o) => !o && set(null)}
        title={`${c.active ? "Deactivate" : "Activate"} ${c.name}?`}
        confirmLabel={c.active ? "Deactivate" : "Activate"}
        destructive={c.active}
        icon={<PowerIcon />}
        onConfirm={async () => {
          await must(api.PATCH("/companies/{id}/skill-categories/{catId}", { ...p, body: { active: !c.active } }))
          done(`${c.name} ${c.active ? "deactivated" : "activated"}`)
        }}
      >
        {c.active ? "It's hidden from the category pickers. Its wages and designations are kept, and you can activate it again." : "It shows in the category pickers again."}
      </ConfirmDialog>
      <DeleteDialog
        open={a === "delete"}
        set={set}
        name={c.name}
        what="This can't be undone. A category that wages or designations use can't be deleted; deactivate it instead."
        onDelete={async () => {
          await must(api.DELETE("/companies/{id}/skill-categories/{catId}", p))
          done("Category deleted")
        }}
      />
    </>
  )
}

function WageActions({ w, companyId }: { w: Wage; companyId: string }) {
  const qc = useQueryClient()
  const [a, set] = useState<Act>(null)
  const p = { params: { path: { id: companyId, wageId: w.id } } }
  const name = `${w.category.name} wage from ${ddmmyyyy(w.validFrom)}`
  const done = (msg: string) => (qc.invalidateQueries({ queryKey: ["minimum-wages", companyId] }), toast.success(msg))
  return (
    <>
      <RowMenu label={name} set={set} />
      <FormDialog
        open={a === "edit"}
        onOpenChange={(o) => !o && set(null)}
        title={`Edit ${w.category.name} wage`}
        description="Registers generated again for these months use the new figures."
        onSave={async (d) => {
          await must(api.PATCH("/companies/{id}/minimum-wages/{wageId}", { ...p, body: wageBody(d) }))
          done("Rate saved")
        }}
      >
        <WageFields w={w} />
      </FormDialog>
      <DeleteDialog
        open={a === "delete"}
        set={set}
        name={name}
        what="This can't be undone. Registers generated again for these months won't find a minimum wage for this category."
        onDelete={async () => {
          await must(api.DELETE("/companies/{id}/minimum-wages/{wageId}", p))
          done("Rate deleted")
        }}
      />
    </>
  )
}

function DesigActions({ d: x, companyId }: { d: Desig; companyId: string }) {
  const qc = useQueryClient()
  const [a, set] = useState<Act>(null)
  const p = { params: { path: { id: companyId, designation: x.designation } } }
  const done = (msg: string) => (qc.invalidateQueries({ queryKey: ["designations", companyId] }), toast.success(msg))
  return (
    <>
      <RowMenu label={x.designation} set={set} />
      <FormDialog
        open={a === "edit"}
        onOpenChange={(o) => !o && set(null)}
        title={`Edit ${x.designation}`}
        description="Change the designation's skill category. To rename it, delete it and add it again."
        onSave={async (d) => {
          await must(api.PATCH("/companies/{id}/designations/{designation}", { ...p, body: { skillCategoryId: str(d, "skillCategoryId") } }))
          done("Designation saved")
        }}
      >
        <CategorySelect companyId={companyId} value={x.skillCategoryId} />
      </FormDialog>
      <DeleteDialog
        open={a === "delete"}
        set={set}
        name={x.designation}
        what="This can't be undone. Paysheet rows with this designation won't match a skill category until it's added again."
        onDelete={async () => {
          await must(api.DELETE("/companies/{id}/designations/{designation}", p))
          done("Designation deleted")
        }}
      />
    </>
  )
}

function Section({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-4" aria-labelledby={id}>
      {children}
    </section>
  )
}

export function MastersPage() {
  const { companyId = "" } = useParams()
  const { data: company } = useCompany(companyId)
  return (
    <Page crumbs={[{ label: "Companies", to: "/companies" }, { label: company?.name ?? "…", to: `/companies/${companyId}` }, { label: "Masters" }]}>
      <Masters companyId={companyId} />
    </Page>
  )
}

/** Skill categories, minimum wages and designations of one company. */
export function Masters({ companyId }: { companyId: string }) {
  const qc = useQueryClient()
  const cats = useSkillCategories(companyId)
  const catName = (id: string) => cats.data?.find((c) => c.id === id)?.name ?? "—"
  const path = { params: { path: { id: companyId } } }

  return (
    <div className="flex flex-col gap-6">
      <Section
        id="cats-h"
      >
        <DataTable
          compact
          title={<h2 id="cats-h" className="text-lg font-semibold">Skill categories</h2>}
          toolbar={
            <FormDialog
              need={["companies:update"]}
              trigger={<><PlusIcon /> Add</>}
              title="Add skill category"
              description="Skill categories group designations for minimum wages."
              onSave={async (d) => {
                const sort = str(d, "sortOrder")
                await must(api.POST("/companies/{id}/skill-categories", { ...path, body: { code: str(d, "code"), name: str(d, "name"), ...(sort && { sortOrder: Number(sort) }) } }))
                await qc.invalidateQueries({ queryKey: ["skill-categories", companyId] })
                toast.success("Category added")
              }}
            >
              <TextField name="code" label="Code" required pattern="[A-Z0-9_]{2,30}" hint="Capitals, digits or _, e.g. SEMI_SKILLED." />
              <TextField name="name" label="Name" required maxLength={500} />
              <TextField name="sortOrder" label="Sort order" type="number" step={1} />
            </FormDialog>
          }
          id="cats"
          queryKey={["skill-categories", companyId]}
          fetch={(query) => api.GET("/companies/{id}/skill-categories", { params: { path: { id: companyId }, query } })}
          rowKey={(c) => c.id}
          searchLabel="Search categories"
          status={{ active: "Active", inactive: "Inactive" }}
          actions={(c) => <CatActions c={c} companyId={companyId} />}
          empty={{ title: "Add a skill category", text: "Skilled, semi-skilled and so on; minimum wages are set per category." }}
          columns={[
            { key: "code", card: "sub", label: "Code", className: "font-mono", cell: (c) => c.code },
            { key: "name", label: "Name", cell: (c) => c.name },
            { key: "status", label: "Status", cell: (c) => <StatusBadge active={c.active} /> },
          ]}
        />
      </Section>

      <Section
        id="wages-h"
      >
        <DataTable
          compact
          title={<h2 id="wages-h" className="text-lg font-semibold">Minimum wages</h2>}
          toolbar={
            <FormDialog
              need={["companies:update"]}
              trigger={<><PlusIcon /> Add</>}
              title="Add minimum wage"
              description="The minimum wage of a skill category from a date onwards."
              onSave={async (d) => {
                await must(
                  api.POST("/companies/{id}/minimum-wages", {
                    ...path,
                    body: { skillCategoryId: str(d, "skillCategoryId"), ...wageBody(d) },
                  }),
                )
                await qc.invalidateQueries({ queryKey: ["minimum-wages", companyId] })
                toast.success("Rate added")
              }}
            >
              <CategorySelect companyId={companyId} />
              <WageFields />
            </FormDialog>
          }
          id="wages"
          queryKey={["minimum-wages", companyId]}
          fetch={(query) => api.GET("/companies/{id}/minimum-wages", { params: { path: { id: companyId }, query } })}
          rowKey={(w) => w.id}
          searchLabel="Search by category"
          actions={(w) => <WageActions w={w} companyId={companyId} />}
          empty={{ title: "Add a minimum wage", text: "The wage each skill category must be paid from a date onwards." }}
          columns={[
            { key: "category", label: "Category", cell: (w) => w.category.name },
            { key: "valid", card: "sub", label: "Valid", cell: (w) => `${ddmmyyyy(w.validFrom)} to ${ddmmyyyy(w.validTo)}` },
            { key: "basic", label: "Basic", className: "text-right tabular-nums", cell: (w) => w.basic },
            { key: "vda", label: "VDA", className: "text-right tabular-nums", cell: (w) => w.vda },
            { key: "total", card: "sub", label: "Total", className: "text-right tabular-nums", cell: (w) => w.total },
            { key: "ot", label: "OT/hour", className: "text-right tabular-nums", cell: (w) => w.overtimePerHour },
          ]}
        />
      </Section>

      <Section
        id="desig-h"
      >
        <DataTable
          compact
          title={<h2 id="desig-h" className="text-lg font-semibold">Designations</h2>}
          toolbar={
            <FormDialog
              need={["companies:update"]}
              trigger={<><PlusIcon /> Add</>}
              title="Set designation's skill category"
              description="Map a designation, as written in the paysheet, to its skill category."
              onSave={async (d) => {
                await must(api.PUT("/companies/{id}/designations", { ...path, body: { designation: str(d, "designation"), skillCategoryId: str(d, "skillCategoryId") } }))
                await qc.invalidateQueries({ queryKey: ["designations", companyId] })
                toast.success("Designation saved")
              }}
            >
              <TextField name="designation" label="Designation" required maxLength={500} hint="As written in the paysheet. An existing designation is updated." />
              <CategorySelect companyId={companyId} />
            </FormDialog>
          }
          id="desig"
          queryKey={["designations", companyId]}
          fetch={(query) => api.GET("/companies/{id}/designations", { params: { path: { id: companyId }, query } })}
          rowKey={(d) => d.designation}
          searchLabel="Search designations"
          actions={(d) => <DesigActions d={d} companyId={companyId} />}
          empty={{ title: "Add a designation", text: "Job titles, each in a skill category." }}
          columns={[
            { key: "designation", label: "Designation", cell: (d) => d.designation },
            { key: "category", card: "sub", label: "Skill category", cell: (d) => catName(d.skillCategoryId) },
          ]}
        />
      </Section>
    </div>
  )
}
