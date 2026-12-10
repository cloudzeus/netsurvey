"use client"

import React, { useState, useCallback, useEffect } from "react"
import { useRouter } from "next/navigation"
import {
  Plus, Loader2, CheckCircle2, XCircle,
  Pencil, Trash2, Tag, MapPin, Users, X, Save, Building2, ExternalLink,
  Paperclip, FileText, FileImage, File as FileIcon, Download, ClipboardList,
} from "lucide-react"
import { Btn } from "@/components/ui/btn"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { type ColDef } from "@/hooks/use-table-prefs"
import { DataTable, type DataColumn, type RowAction } from "@/components/ui/data-table"
import { CustomerDialog, type CustomerRow, type Country, type JobType, type TrdBusiness, type TrdGroup } from "./customer-dialog"
import { BranchDialog, type TrdBranchRow } from "./branch-dialog"
import { CustomerFileUploadDialog } from "./customer-file-upload-dialog"
import { saveCustomerKads, saveCustomerGeodata } from "@/app/actions/aeede"
import { SiteSurveyDialog, type SurveyUser, type SurveyCustomer } from "@/components/site-survey/site-survey-dialog"
import dynamic from "next/dynamic"

const AddressMap = dynamic(
  () => import("../aeede/address-map").then((m) => m.AddressMap),
  { ssr: false, loading: () => (
    <div className="w-full h-full flex items-center justify-center rounded-xl" style={{ background: "var(--muted)" }}>
      <Loader2 className="size-4 animate-spin" style={{ color: "var(--muted-foreground)" }} />
    </div>
  )},
)

// ─── Column definitions ────────────────────────────────────────────────────────

const COLUMNS: ColDef[] = [
  { key: "name",    label: "Name",     sortable: true,  defaultVisible: true,  alwaysVisible: true  },
  { key: "afm",     label: "AFM",      sortable: true,  defaultVisible: true,  alwaysVisible: false },
  { key: "city",    label: "City",     sortable: true,  defaultVisible: true,  alwaysVisible: false },
  { key: "phone01", label: "Phone",    sortable: false, defaultVisible: true,  alwaysVisible: false },
  { key: "email",   label: "Email",    sortable: true,  defaultVisible: true,  alwaysVisible: false },
  { key: "isprosp", label: "Type",     sortable: true,  defaultVisible: true,  alwaysVisible: false },
  { key: "trdr",    label: "TRDR",     sortable: true,  defaultVisible: false, alwaysVisible: false },
  { key: "address", label: "Address",  sortable: false, defaultVisible: false, alwaysVisible: false },
  { key: "zip",     label: "ZIP",      sortable: false, defaultVisible: false, alwaysVisible: false },
  { key: "country", label: "Country",  sortable: false, defaultVisible: false, alwaysVisible: false },
  { key: "insdate", label: "Created",  sortable: true,  defaultVisible: false, alwaysVisible: false },
  { key: "upddate", label: "Updated",  sortable: true,  defaultVisible: false, alwaysVisible: false },
]

const DEFAULT_WIDTHS: Record<string, number> = {
  name: 220, afm: 110, city: 120, phone01: 130, email: 180,
  isprosp: 100, trdr: 70, address: 180, zip: 80, country: 80,
  insdate: 110, upddate: 110,
}

type SortField = "trdr" | "name" | "afm" | "city" | "email" | "isprosp" | "insdate" | "upddate"

// ─── Sub-components ────────────────────────────────────────────────────────────

const BADGE_COLORS = [
  "bg-indigo-500/15 text-indigo-400 border-indigo-500/25",
  "bg-violet-500/15 text-violet-400 border-violet-500/25",
  "bg-sky-500/15 text-sky-400 border-sky-500/25",
  "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
  "bg-rose-500/15 text-rose-400 border-rose-500/25",
  "bg-amber-500/15 text-amber-400 border-amber-500/25",
  "bg-teal-500/15 text-teal-400 border-teal-500/25",
] as const

function badgeColor(label: string) {
  let h = 0
  for (let i = 0; i < label.length; i++) h = (h * 31 + label.charCodeAt(i)) >>> 0
  return BADGE_COLORS[h % BADGE_COLORS.length]
}

function DetailRow({ label, value, badge, mono }: { label: string; value: string | number | boolean | null | undefined; badge?: boolean; mono?: boolean }) {
  if (value === null || value === undefined || value === "") return null
  return (
    <div className="flex items-center justify-between gap-4 py-1.5 border-b border-dotted border-[var(--border)]/60 last:border-0">
      <span className="text-[length:var(--fs-10)] font-semibold uppercase tracking-wider shrink-0" style={{ color: "var(--muted-foreground)", opacity: 0.7 }}>
        {label}
      </span>
      {badge ? (
        <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[length:var(--fs-10)] font-bold border shrink-0", badgeColor(label))}>
          {String(value)}
        </span>
      ) : (
        <span className={cn("text-[length:var(--fs-12)] text-right", mono ? "font-mono" : "font-medium")} style={{ color: "var(--foreground)" }}>
          {String(value)}
        </span>
      )}
    </div>
  )
}

const SECTION_STYLES: Record<string, { border: string; bg: string; title: string }> = {
  violet:  { border: "border-l-violet-500/40",  bg: "bg-violet-500/[4%]",  title: "text-violet-400/70"  },
  indigo:  { border: "border-l-indigo-500/40",  bg: "bg-indigo-500/[4%]",  title: "text-indigo-400/70"  },
  emerald: { border: "border-l-emerald-500/40", bg: "bg-emerald-500/[4%]", title: "text-emerald-400/70" },
  sky:     { border: "border-l-sky-500/40",     bg: "bg-sky-500/[4%]",     title: "text-sky-400/70"     },
  amber:   { border: "border-l-amber-500/40",   bg: "bg-amber-500/[4%]",   title: "text-amber-400/70"   },
  rose:    { border: "border-l-rose-500/40",    bg: "bg-rose-500/[4%]",    title: "text-rose-400/70"    },
}

function Section({ accent, title, children }: { accent: keyof typeof SECTION_STYLES; title: string; children: React.ReactNode }) {
  const s = SECTION_STYLES[accent] ?? SECTION_STYLES.indigo!
  return (
    <div className={cn("rounded-xl border-l-2 px-3 py-2.5", s.border, s.bg)}>
      <p className={cn("text-[length:var(--fs-9)] font-black uppercase tracking-widest mb-2", s.title)}>{title}</p>
      {children}
    </div>
  )
}

function countryName(id: number | null, countries: Country[]): string | null {
  if (id == null) return null
  return countries.find((c) => c.id === id)?.name ?? String(id)
}

function jobtypeName(id: number | null, jobtypes: JobType[]): string | null {
  if (id == null) return null
  return jobtypes.find((j) => j.id === id)?.name ?? String(id)
}

function trdBusinessName(id: number | null, businesses: TrdBusiness[]): string | null {
  if (id == null) return null
  return businesses.find((b) => b.id === id)?.name ?? String(id)
}

function trdGroupName(id: number | null, groups: TrdGroup[]): string | null {
  if (id == null) return null
  return groups.find((g) => g.id === id)?.name ?? String(id)
}

type CompanyKadRow = { id: number; kadCode: string; kadDescription: string; kadType: string }

type CustomerFileRow = {
  id: number; customerId: number; surveyId: number | null
  section: string | null; type: string | null
  name: string; cdnUrl: string; mimeType: string; size: number
  uploadedBy: string | null; createdAt: string
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function FileTypeIcon({ mimeType }: { mimeType: string }) {
  if (mimeType.startsWith("image/"))       return <FileImage className="size-4 text-sky-400" />
  if (mimeType === "application/pdf")      return <FileText  className="size-4 text-rose-400" />
  if (mimeType.startsWith("text/"))        return <FileText  className="size-4 text-amber-400" />
  return <FileIcon className="size-4" style={{ color: "var(--muted-foreground)" }} />
}

type ContactRow = {
  id: number; customerId: number
  name: string | null; position: string | null; email: string | null
  phone: string | null; mobile: string | null; address: string | null
  zip: string | null; city: string | null; country: string | null; remarks: string | null
}

type ContactFormData = Omit<ContactRow, "id" | "customerId">

const EMPTY_CONTACT: ContactFormData = { name: "", position: "", email: "", phone: "", mobile: "", address: "", zip: "", city: "", country: "", remarks: "" }

function ContactForm({ initial, onSave, onCancel, saving }: {
  initial: ContactFormData
  onSave: (data: ContactFormData) => void
  onCancel: () => void
  saving: boolean
}) {
  const [form, setForm] = useState<ContactFormData>(initial)
  const set = (k: keyof ContactFormData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const fieldCls = "w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 py-1.5 text-[length:var(--fs-12)] outline-none focus:border-indigo-500/60 placeholder:text-[var(--muted-foreground)]/50"

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)]/20 p-4 space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        <div className="space-y-1">
          <label className="text-[length:var(--fs-10)] font-semibold uppercase tracking-wider" style={{ color: "var(--muted-foreground)" }}>Name</label>
          <input className={fieldCls} value={form.name ?? ""} onChange={set("name")} placeholder="Full name" />
        </div>
        <div className="space-y-1">
          <label className="text-[length:var(--fs-10)] font-semibold uppercase tracking-wider" style={{ color: "var(--muted-foreground)" }}>Position</label>
          <input className={fieldCls} value={form.position ?? ""} onChange={set("position")} placeholder="Job title" />
        </div>
        <div className="space-y-1">
          <label className="text-[length:var(--fs-10)] font-semibold uppercase tracking-wider" style={{ color: "var(--muted-foreground)" }}>Email</label>
          <input className={fieldCls} type="email" value={form.email ?? ""} onChange={set("email")} placeholder="email@example.com" />
        </div>
        <div className="space-y-1">
          <label className="text-[length:var(--fs-10)] font-semibold uppercase tracking-wider" style={{ color: "var(--muted-foreground)" }}>Phone</label>
          <input className={fieldCls} value={form.phone ?? ""} onChange={set("phone")} placeholder="+30 210..." />
        </div>
        <div className="space-y-1">
          <label className="text-[length:var(--fs-10)] font-semibold uppercase tracking-wider" style={{ color: "var(--muted-foreground)" }}>Mobile</label>
          <input className={fieldCls} value={form.mobile ?? ""} onChange={set("mobile")} placeholder="+30 69..." />
        </div>
        <div className="space-y-1">
          <label className="text-[length:var(--fs-10)] font-semibold uppercase tracking-wider" style={{ color: "var(--muted-foreground)" }}>Address</label>
          <input className={fieldCls} value={form.address ?? ""} onChange={set("address")} placeholder="Street" />
        </div>
        <div className="space-y-1">
          <label className="text-[length:var(--fs-10)] font-semibold uppercase tracking-wider" style={{ color: "var(--muted-foreground)" }}>ZIP</label>
          <input className={fieldCls} value={form.zip ?? ""} onChange={set("zip")} placeholder="ZIP" />
        </div>
        <div className="space-y-1">
          <label className="text-[length:var(--fs-10)] font-semibold uppercase tracking-wider" style={{ color: "var(--muted-foreground)" }}>City</label>
          <input className={fieldCls} value={form.city ?? ""} onChange={set("city")} placeholder="City" />
        </div>
        <div className="space-y-1">
          <label className="text-[length:var(--fs-10)] font-semibold uppercase tracking-wider" style={{ color: "var(--muted-foreground)" }}>Country</label>
          <input className={fieldCls} value={form.country ?? ""} onChange={set("country")} placeholder="Country" />
        </div>
        <div className="space-y-1 col-span-2 lg:col-span-3">
          <label className="text-[length:var(--fs-10)] font-semibold uppercase tracking-wider" style={{ color: "var(--muted-foreground)" }}>Remarks</label>
          <textarea className={cn(fieldCls, "resize-none")} rows={2} value={form.remarks ?? ""} onChange={set("remarks")} placeholder="Notes…" />
        </div>
      </div>
      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={() => onSave(form)}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[length:var(--fs-11)] font-semibold bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 hover:bg-indigo-500/25 transition-colors disabled:opacity-50"
        >
          {saving ? <Loader2 className="size-3 animate-spin" /> : <Save className="size-3" />}
          Save
        </button>
        <button
          onClick={onCancel}
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[length:var(--fs-11)] font-semibold border border-[var(--border)] hover:bg-[var(--muted)]/50 transition-colors"
          style={{ color: "var(--muted-foreground)" }}
        >
          <X className="size-3" />
          Cancel
        </button>
      </div>
    </div>
  )
}

function ExpandedRow({ c, countries, jobtypes, businesses, trdgroups, branchRefreshKey, fileRefreshKey, onAddBranch, onEditBranch, onAddFile }: {
  c: CustomerRow; countries: Country[]; jobtypes: JobType[]; businesses: TrdBusiness[]; trdgroups: TrdGroup[]
  branchRefreshKey: number
  fileRefreshKey: number
  onAddBranch: () => void
  onEditBranch: (b: TrdBranchRow) => void
  onAddFile: () => void
}) {
  const [tab, setTab]   = useState<"details" | "contacts" | "kad" | "map" | "branches" | "files">("details")
  const [kads, setKads] = useState<CompanyKadRow[] | null>(null)
  const [kadLoading, setKadLoading] = useState(false)

  // Branches state
  const [branches,        setBranches]        = useState<TrdBranchRow[] | null>(null)
  const [branchesLoading, setBranchesLoading] = useState(false)
  const [deletingBranchId, setDeletingBranchId] = useState<number | null>(null)

  // Files state
  const [files,        setFiles]        = useState<CustomerFileRow[] | null>(null)
  const [filesLoading, setFilesLoading] = useState(false)
  const [deletingFileId, setDeletingFileId] = useState<number | null>(null)

  // Reset caches when parent signals a refresh
  useEffect(() => { setBranches(null) }, [branchRefreshKey])
  useEffect(() => { setFiles(null) }, [fileRefreshKey])

  useEffect(() => {
    if (tab !== "branches" || branches !== null) return
    setBranchesLoading(true)
    fetch(`/api/customers/${c.id}/branches`)
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setBranches(data))
      .catch(() => setBranches([]))
      .finally(() => setBranchesLoading(false))
  }, [tab, c.id, branches])

  useEffect(() => {
    if (tab !== "files" || files !== null) return
    setFilesLoading(true)
    fetch(`/api/customers/${c.id}/files`)
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setFiles(data))
      .catch(() => setFiles([]))
      .finally(() => setFilesLoading(false))
  }, [tab, c.id, files])

  // Contacts state
  const [contacts, setContacts]           = useState<ContactRow[] | null>(null)
  const [contactsLoading, setContactsLoading] = useState(false)
  const [showAddForm, setShowAddForm]     = useState(false)
  const [editingId, setEditingId]         = useState<number | null>(null)
  const [savingContact, setSavingContact] = useState(false)
  const [deletingId, setDeletingId]       = useState<number | null>(null)

  useEffect(() => {
    if (tab !== "kad" || kads !== null) return
    setKadLoading(true)
    fetch(`/api/customers/${c.id}/kads`)
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setKads(data))
      .catch(() => setKads([]))
      .finally(() => setKadLoading(false))
  }, [tab, c.id, kads])

  useEffect(() => {
    if (tab !== "contacts" || contacts !== null) return
    setContactsLoading(true)
    fetch(`/api/customers/${c.id}/contacts`)
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setContacts(data))
      .catch(() => setContacts([]))
      .finally(() => setContactsLoading(false))
  }, [tab, c.id, contacts])

  async function handleAddContact(data: ContactFormData) {
    setSavingContact(true)
    try {
      const res = await fetch(`/api/customers/${c.id}/contacts`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      })
      if (res.ok) {
        const created = await res.json()
        setContacts((prev) => [...(prev ?? []), created])
        setShowAddForm(false)
      }
    } finally { setSavingContact(false) }
  }

  async function handleEditContact(id: number, data: ContactFormData) {
    setSavingContact(true)
    try {
      const res = await fetch(`/api/customers/${c.id}/contacts/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      })
      if (res.ok) {
        const updated = await res.json()
        setContacts((prev) => prev?.map((ct) => ct.id === id ? updated : ct) ?? null)
        setEditingId(null)
      }
    } finally { setSavingContact(false) }
  }

  async function handleDeleteContact(id: number) {
    setDeletingId(id)
    try {
      await fetch(`/api/customers/${c.id}/contacts/${id}`, { method: "DELETE" })
      setContacts((prev) => prev?.filter((ct) => ct.id !== id) ?? null)
    } finally { setDeletingId(null) }
  }

  const primaryKads   = kads?.filter((k) => k.kadType === "1") ?? []
  const secondaryKads = kads?.filter((k) => k.kadType !== "1") ?? []

  async function handleDeleteBranch(branchId: number) {
    setDeletingBranchId(branchId)
    try {
      await fetch(`/api/customers/${c.id}/branches/${branchId}`, { method: "DELETE" })
      setBranches((prev) => prev?.filter((b) => b.id !== branchId) ?? null)
    } finally {
      setDeletingBranchId(null)
    }
  }

  async function handleDeleteFile(fileId: number) {
    setDeletingFileId(fileId)
    try {
      await fetch(`/api/customers/${c.id}/files/${fileId}`, { method: "DELETE" })
      setFiles((prev) => prev?.filter((f) => f.id !== fileId) ?? null)
    } finally {
      setDeletingFileId(null)
    }
  }

  return (
    <div className="py-4 px-6" style={{ background: "rgba(43,58,134,0.03)" }}>

        {/* Tabs */}
        <div className="flex items-center gap-0.5 mb-4 border-b border-[var(--border)]">
          {(["details", "contacts", "kad", "branches", "files", "map"] as const).map((t) => {
            const hasMap = c.latitude != null && c.longitude != null
            const label =
              t === "details"    ? "Details"
              : t === "contacts"  ? `Contacts${contacts ? ` (${contacts.length})` : ""}`
              : t === "kad"       ? `KAD${kads ? ` (${kads.length})` : ""}`
              : t === "branches"  ? `Branches${branches ? ` (${branches.length})` : ""}`
              : t === "files"     ? `Files${files ? ` (${files.length})` : ""}`
              : "Map"
            return (
              <button
                key={t}
                onClick={(e) => { e.stopPropagation(); setTab(t) }}
                className={cn(
                  "relative px-3.5 py-2 text-[length:var(--fs-11)] font-semibold transition-colors select-none flex items-center gap-1.5",
                  tab === t ? "text-[var(--foreground)]" : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]",
                  t === "map" && !hasMap && "opacity-40 cursor-not-allowed",
                )}
                disabled={t === "map" && !hasMap}
              >
                {t === "contacts" && <Users className="size-3" />}
                {t === "branches" && <Building2 className="size-3" />}
                {t === "files"    && <Paperclip className="size-3" />}
                {t === "map"      && <MapPin className="size-3" />}
                {label}
                {tab === t && <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-indigo-500" />}
              </button>
            )
          })}
        </div>

        {/* ── Details tab ── */}
        {tab === "details" && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">

            {/* Identity */}
            {(c.sotitle || c.irsdata || c.registrationDate || c.gemiCode) && (
              <Section accent="violet" title="Ταυτότητα">
                <DetailRow label="SO Title"          value={c.sotitle} />
                <DetailRow label="IRS Data"          value={c.irsdata} mono />
                <DetailRow label="Registration Date" value={c.registrationDate ? new Date(c.registrationDate).toLocaleDateString() : null} />
                <DetailRow label="GEMI Code"         value={c.gemiCode} mono />
              </Section>
            )}

            {/* Classification */}
            {(c.jobtype || c.trdbusiness || c.trdpgroup || c.jobtypetrd) && (
              <Section accent="indigo" title="Κατηγοριοποίηση">
                <DetailRow label="Job Type"  value={jobtypeName(c.jobtype, jobtypes)} badge />
                <DetailRow label="Business"  value={trdBusinessName(c.trdbusiness, businesses)} badge />
                <DetailRow label="TRD Group" value={trdGroupName(c.trdpgroup, trdgroups)} badge />
                <DetailRow label="Job TRD"   value={c.jobtypetrd} badge />
              </Section>
            )}

            {/* Location */}
            {(c.address || c.zip || c.district || c.area || c.country) && (
              <Section accent="emerald" title="Τοποθεσία">
                <DetailRow label="Country"  value={countryName(c.country, countries)} badge />
                <DetailRow label="Address"  value={c.address} />
                <DetailRow label="ZIP"      value={c.zip} mono />
                <DetailRow label="District" value={c.district} />
                <DetailRow label="Area"     value={c.area} />
                {c.latitude != null && c.longitude != null && (
                  <DetailRow label="Lat/Lng" value={`${c.latitude}, ${c.longitude}`} mono />
                )}
              </Section>
            )}

            {/* Contact */}
            {(c.phone02 || c.emailacc || c.webpage) && (
              <Section accent="sky" title="Επικοινωνία">
                <DetailRow label="Phone 2"   value={c.phone02} mono />
                <DetailRow label="Email acc" value={c.emailacc} />
                <DetailRow label="Webpage"   value={c.webpage} />
              </Section>
            )}

            {/* Meta */}
            {(c.prjcs || c.consent || c.insdate || c.upddate || c.numberOfEmployees) && (
              <Section accent="amber" title="Στοιχεία">
                <DetailRow label="PRJCS"     value={c.prjcs} mono />
                <DetailRow label="Employees" value={c.numberOfEmployees} />
                <DetailRow label="Consent"   value={c.consent ? "Yes" : undefined} badge />
                <DetailRow label="Created"   value={c.insdate ? new Date(c.insdate).toLocaleDateString() : null} />
                <DetailRow label="Updated"   value={c.upddate ? new Date(c.upddate).toLocaleDateString() : null} />
              </Section>
            )}

            {/* Remark — full width */}
            {c.remark && (
              <div className="col-span-full">
                <Section accent="rose" title="Σημείωση">
                  <p className="text-[length:var(--fs-12)] whitespace-pre-wrap font-medium" style={{ color: "var(--foreground)" }}>{c.remark}</p>
                </Section>
              </div>
            )}

          </div>
        )}

        {/* ── Contacts tab ── */}
        {tab === "contacts" && (
          <div onClick={(e) => e.stopPropagation()} className="space-y-3">

            {contactsLoading && (
              <div className="flex items-center gap-2 py-6 text-[length:var(--fs-12)]" style={{ color: "var(--muted-foreground)" }}>
                <Loader2 className="size-3.5 animate-spin" /> Loading contacts…
              </div>
            )}

            {!contactsLoading && contacts && contacts.length === 0 && !showAddForm && (
              <div className="flex items-center gap-2.5 py-6 text-[length:var(--fs-12)]" style={{ color: "var(--muted-foreground)" }}>
                <Users className="size-3.5 shrink-0" />
                No contacts yet.
              </div>
            )}

            {!contactsLoading && contacts && contacts.map((ct) => (
              editingId === ct.id ? (
                <ContactForm
                  key={ct.id}
                  initial={{ name: ct.name, position: ct.position, email: ct.email, phone: ct.phone, mobile: ct.mobile, address: ct.address, zip: ct.zip, city: ct.city, country: ct.country, remarks: ct.remarks }}
                  onSave={(data) => handleEditContact(ct.id, data)}
                  onCancel={() => setEditingId(null)}
                  saving={savingContact}
                />
              ) : (
                <div key={ct.id} className="flex items-start gap-3 rounded-xl border border-[var(--border)] px-4 py-3 hover:bg-[var(--muted)]/20 transition-colors group">
                  {/* Avatar */}
                  <div className="size-8 rounded-full bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center shrink-0 mt-0.5">
                    <span className="text-[length:var(--fs-11)] font-bold text-indigo-400">
                      {(ct.name ?? "?").charAt(0).toUpperCase()}
                    </span>
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0 grid grid-cols-2 gap-x-6 gap-y-0.5 sm:grid-cols-3 lg:grid-cols-4">
                    {ct.name     && <span className="col-span-full text-[length:var(--fs-13)] font-semibold" style={{ color: "var(--foreground)" }}>{ct.name}</span>}
                    {ct.position && <span className="col-span-full text-[length:var(--fs-11)] mb-1" style={{ color: "var(--muted-foreground)" }}>{ct.position}</span>}
                    {ct.email    && <span className="text-[length:var(--fs-11)] font-mono truncate" style={{ color: "var(--foreground)" }}>{ct.email}</span>}
                    {ct.phone    && <span className="text-[length:var(--fs-11)] font-mono" style={{ color: "var(--foreground)" }}>{ct.phone}</span>}
                    {ct.mobile   && <span className="text-[length:var(--fs-11)] font-mono" style={{ color: "var(--foreground)" }}>{ct.mobile}</span>}
                    {(ct.address || ct.city || ct.zip) && (
                      <span className="text-[length:var(--fs-11)] truncate" style={{ color: "var(--muted-foreground)" }}>
                        {[ct.address, ct.zip, ct.city, ct.country].filter(Boolean).join(", ")}
                      </span>
                    )}
                    {ct.remarks  && <span className="col-span-full text-[length:var(--fs-11)] mt-1 italic" style={{ color: "var(--muted-foreground)" }}>{ct.remarks}</span>}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      onClick={() => setEditingId(ct.id)}
                      className="rounded-md p-1.5 hover:bg-[var(--muted)] transition-colors"
                      style={{ color: "var(--muted-foreground)" }}
                    >
                      <Pencil className="size-3" />
                    </button>
                    <button
                      onClick={() => handleDeleteContact(ct.id)}
                      disabled={deletingId === ct.id}
                      className="rounded-md p-1.5 hover:bg-rose-500/10 hover:text-rose-400 transition-colors disabled:opacity-50"
                      style={{ color: "var(--muted-foreground)" }}
                    >
                      {deletingId === ct.id ? <Loader2 className="size-3 animate-spin" /> : <Trash2 className="size-3" />}
                    </button>
                  </div>
                </div>
              )
            ))}

            {showAddForm && (
              <ContactForm
                initial={EMPTY_CONTACT}
                onSave={handleAddContact}
                onCancel={() => setShowAddForm(false)}
                saving={savingContact}
              />
            )}

            {!contactsLoading && !showAddForm && editingId === null && (
              <button
                onClick={() => setShowAddForm(true)}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[length:var(--fs-11)] font-semibold border border-dashed border-[var(--border)] hover:border-indigo-500/40 hover:bg-indigo-500/5 transition-colors"
                style={{ color: "var(--muted-foreground)" }}
              >
                <Plus className="size-3" />
                Add contact
              </button>
            )}

          </div>
        )}

        {/* ── KAD tab ── */}
        {tab === "kad" && (
          <div onClick={(e) => e.stopPropagation()}>
            {kadLoading && (
              <div className="flex items-center gap-2 py-6 text-[length:var(--fs-12)]" style={{ color: "var(--muted-foreground)" }}>
                <Loader2 className="size-3.5 animate-spin" /> Φόρτωση ΚΑΔ…
              </div>
            )}

            {!kadLoading && kads && kads.length === 0 && (
              <div className="flex items-center gap-2.5 py-6 text-[length:var(--fs-12)]" style={{ color: "var(--muted-foreground)" }}>
                <Tag className="size-3.5 shrink-0" />
                Δεν υπάρχουν ΚΑΔ. Χρησιμοποιήστε &ldquo;Get KAD&rdquo; από τις ενέργειες.
              </div>
            )}

            {!kadLoading && kads && kads.length > 0 && (
              <div className="space-y-4">

                {/* Primary */}
                {primaryKads.length > 0 && (
                  <div>
                    <p className="text-[length:var(--fs-9)] font-black uppercase tracking-widest mb-2 text-indigo-400/70">Κύρια Δραστηριότητα</p>
                    <div className="space-y-px">
                      {primaryKads.map((kad) => (
                        <div key={kad.id} className="flex items-center gap-3 rounded-lg px-3 py-2.5 bg-indigo-500/5 border border-indigo-500/15">
                          <span className="text-[length:var(--fs-11)] font-mono font-bold text-indigo-400 shrink-0 w-20">{kad.kadCode}</span>
                          <span className="text-[length:var(--fs-12)] font-medium flex-1" style={{ color: "var(--foreground)" }}>{kad.kadDescription}</span>
                          <Badge variant="info" className="shrink-0">ΚΥΡΙΑ</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Secondary */}
                {secondaryKads.length > 0 && (
                  <div>
                    <p className="text-[length:var(--fs-9)] font-black uppercase tracking-widest mb-2 text-zinc-400/70">Δευτερεύουσες Δραστηριότητες ({secondaryKads.length})</p>
                    <div className="space-y-px">
                      {secondaryKads.map((kad) => (
                        <div key={kad.id} className="flex items-center gap-3 rounded-lg px-3 py-2 border border-[var(--border)]/60 hover:bg-[var(--muted)]/30 transition-colors">
                          <span className="text-[length:var(--fs-11)] font-mono font-semibold shrink-0 w-20" style={{ color: "var(--muted-foreground)" }}>{kad.kadCode}</span>
                          <span className="text-[length:var(--fs-12)] flex-1" style={{ color: "var(--foreground)" }}>{kad.kadDescription}</span>
                          <Badge variant="neutral" className="shrink-0">ΔΕΥΤΕΡ.</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            )}
          </div>
        )}

        {/* ── Branches tab ── */}
        {tab === "branches" && (
          <div onClick={(e) => e.stopPropagation()} className="space-y-2">

            {branchesLoading && (
              <div className="flex items-center gap-2 py-6 text-[length:var(--fs-12)]" style={{ color: "var(--muted-foreground)" }}>
                <Loader2 className="size-3.5 animate-spin" /> Loading branches…
              </div>
            )}

            {!branchesLoading && branches && branches.length === 0 && (
              <div className="flex items-center gap-2.5 py-6 text-[length:var(--fs-12)]" style={{ color: "var(--muted-foreground)" }}>
                <Building2 className="size-3.5 shrink-0" />
                No branches yet. Add one manually.
              </div>
            )}

            {!branchesLoading && branches && branches.map((b) => (
              <div key={b.id} className="flex items-start gap-3 rounded-xl border border-[var(--border)] px-4 py-3 hover:bg-[var(--muted)]/20 transition-colors group">
                {/* Icon */}
                <div className="size-8 rounded-full bg-sky-500/15 border border-sky-500/25 flex items-center justify-center shrink-0 mt-0.5">
                  <Building2 className="size-3.5 text-sky-400" />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0 grid grid-cols-2 gap-x-6 gap-y-0.5 sm:grid-cols-3 lg:grid-cols-4">
                  {b.name    && <span className="col-span-full text-[length:var(--fs-13)] font-semibold" style={{ color: "var(--foreground)" }}>{b.name}</span>}
                  {b.code    && <span className="text-[length:var(--fs-11)] font-mono" style={{ color: "var(--muted-foreground)" }}>#{b.code}</span>}
                  {b.trdbranch != null && <span className="text-[length:var(--fs-11)] font-mono" style={{ color: "var(--muted-foreground)" }}>S1: {b.trdbranch}</span>}
                  {b.address && <span className="col-span-full text-[length:var(--fs-11)] truncate" style={{ color: "var(--muted-foreground)" }}>{[b.address, b.zip, b.areas, b.district].filter(Boolean).join(", ")}</span>}
                  {b.phone1  && <span className="text-[length:var(--fs-11)] font-mono" style={{ color: "var(--foreground)" }}>{b.phone1}</span>}
                  {b.phone2  && <span className="text-[length:var(--fs-11)] font-mono" style={{ color: "var(--foreground)" }}>{b.phone2}</span>}
                  {b.email   && <span className="text-[length:var(--fs-11)] font-mono truncate" style={{ color: "var(--foreground)" }}>{b.email}</span>}
                  {b.remarks && <span className="col-span-full text-[length:var(--fs-11)] mt-1 italic" style={{ color: "var(--muted-foreground)" }}>{b.remarks}</span>}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <button
                    onClick={() => onEditBranch(b)}
                    className="rounded-md p-1.5 hover:bg-[var(--muted)] transition-colors"
                    style={{ color: "var(--muted-foreground)" }}
                  >
                    <Pencil className="size-3" />
                  </button>
                  <button
                    onClick={() => handleDeleteBranch(b.id)}
                    disabled={deletingBranchId === b.id}
                    className="rounded-md p-1.5 hover:bg-rose-500/10 hover:text-rose-400 transition-colors disabled:opacity-50"
                    style={{ color: "var(--muted-foreground)" }}
                  >
                    {deletingBranchId === b.id ? <Loader2 className="size-3 animate-spin" /> : <Trash2 className="size-3" />}
                  </button>
                </div>
              </div>
            ))}

            {!branchesLoading && (
              <button
                onClick={onAddBranch}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[length:var(--fs-11)] font-semibold border border-dashed border-[var(--border)] hover:border-sky-500/40 hover:bg-sky-500/5 transition-colors"
                style={{ color: "var(--muted-foreground)" }}
              >
                <Plus className="size-3" />
                Add branch
              </button>
            )}

          </div>
        )}

        {/* ── Files tab ── */}
        {tab === "files" && (
          <div onClick={(e) => e.stopPropagation()} className="space-y-2">

            {filesLoading && (
              <div className="flex items-center gap-2 py-6 text-[length:var(--fs-12)]" style={{ color: "var(--muted-foreground)" }}>
                <Loader2 className="size-3.5 animate-spin" /> Loading files…
              </div>
            )}

            {!filesLoading && files && files.length === 0 && (
              <div className="flex items-center gap-2.5 py-6 text-[length:var(--fs-12)]" style={{ color: "var(--muted-foreground)" }}>
                <Paperclip className="size-3.5 shrink-0" />
                No files uploaded yet.
              </div>
            )}

            {!filesLoading && files && files.map((f) => (
              <div key={f.id} className="flex items-center gap-3 rounded-xl border border-[var(--border)] px-4 py-3 hover:bg-[var(--muted)]/20 transition-colors group">
                {/* Icon */}
                <div className="size-8 rounded-lg bg-[var(--muted)]/50 border border-[var(--border)] flex items-center justify-center shrink-0">
                  <FileTypeIcon mimeType={f.mimeType} />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-[length:var(--fs-13)] font-semibold truncate" style={{ color: "var(--foreground)" }}>{f.name}</p>
                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                    {f.type && (
                      <span className="px-1.5 py-0.5 rounded text-[length:var(--fs-9)] font-semibold uppercase tracking-wide bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                        {f.type}
                      </span>
                    )}
                    {f.section && (
                      <span className="px-1.5 py-0.5 rounded text-[length:var(--fs-9)] font-semibold uppercase tracking-wide bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        {f.section}
                      </span>
                    )}
                  </div>
                  <p className="text-[length:var(--fs-10)] font-mono mt-0.5" style={{ color: "var(--muted-foreground)" }}>
                    {formatBytes(f.size)} · {f.mimeType} · {new Date(f.createdAt).toLocaleDateString()}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <a
                    href={f.cdnUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="rounded-md p-1.5 hover:bg-[var(--muted)] transition-colors"
                    style={{ color: "var(--muted-foreground)" }}
                  >
                    <Download className="size-3" />
                  </a>
                  <button
                    onClick={() => handleDeleteFile(f.id)}
                    disabled={deletingFileId === f.id}
                    className="rounded-md p-1.5 hover:bg-rose-500/10 hover:text-rose-400 transition-colors disabled:opacity-50"
                    style={{ color: "var(--muted-foreground)" }}
                  >
                    {deletingFileId === f.id ? <Loader2 className="size-3 animate-spin" /> : <Trash2 className="size-3" />}
                  </button>
                </div>
              </div>
            ))}

            {!filesLoading && (
              <button
                onClick={onAddFile}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[length:var(--fs-11)] font-semibold border border-dashed border-[var(--border)] hover:border-indigo-500/40 hover:bg-indigo-500/5 transition-colors"
                style={{ color: "var(--muted-foreground)" }}
              >
                <Plus className="size-3" />
                Upload file
              </button>
            )}

          </div>
        )}

        {/* ── Map tab ── */}
        {tab === "map" && c.latitude != null && c.longitude != null && (
          <div onClick={(e) => e.stopPropagation()}>
            <div className="rounded-xl overflow-hidden border border-[var(--border)]" style={{ height: 340 }}>
              <AddressMap
                lat={c.latitude}
                lon={c.longitude}
                label={[c.name, c.address, c.city].filter(Boolean).join(" — ")}
              />
            </div>
            <p className="mt-2 text-[length:var(--fs-11)] font-mono" style={{ color: "var(--muted-foreground)" }}>
              {c.latitude.toFixed(6)}, {c.longitude.toFixed(6)}
            </p>
          </div>
        )}

    </div>
  )
}

// ─── Main component ────────────────────────────────────────────────────────────

type Props = { initialCustomers: CustomerRow[]; total: number; users: SurveyUser[] }

export function CustomersTable({ initialCustomers, total: initialTotal, users }: Props) {
  const router = useRouter()

  const [customers,  setCustomers]  = useState(initialCustomers)
  const [total,      setTotal]      = useState(initialTotal)
  const [search,     setSearch]     = useState("")
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<CustomerRow | null>(null)
  const [deletingId, setDeletingId]   = useState<number | null>(null)
  const [kadLoadingId, setKadLoadingId] = useState<number | null>(null)
  const [kadResult, setKadResult]       = useState<{ id: number; ok: boolean; msg: string } | null>(null)
  const [geoLoadingId, setGeoLoadingId] = useState<number | null>(null)
  const [geoResult, setGeoResult]       = useState<{ id: number; ok: boolean; msg: string } | null>(null)
  const [branchDialogOpen, setBranchDialogOpen]         = useState(false)
  const [branchDialogCustomerId, setBranchDialogCustomerId] = useState<number | null>(null)
  const [branchDialogBranch, setBranchDialogBranch]     = useState<TrdBranchRow | null>(null)
  const [branchRefreshKeys, setBranchRefreshKeys]       = useState<Record<number, number>>({})
  const [fileUploadCustomer, setFileUploadCustomer]     = useState<CustomerRow | null>(null)
  const [fileRefreshKeys,    setFileRefreshKeys]         = useState<Record<number, number>>({})
  const [surveyCustomer,    setSurveyCustomer]           = useState<SurveyCustomer | null>(null)
  const [surveyDialogOpen,  setSurveyDialogOpen]         = useState(false)
  const [loading,    setLoading]    = useState(false)
  const [countries,  setCountries]  = useState<Country[]>([])
  const [jobtypes,   setJobtypes]   = useState<JobType[]>([])
  const [businesses, setBusinesses] = useState<TrdBusiness[]>([])
  const [trdgroups,  setTrdgroups]  = useState<TrdGroup[]>([])

  useEffect(() => {
    fetch("/api/s1/countries")
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setCountries(data))
      .catch(() => {})
    fetch("/api/s1/jobtypes")
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setJobtypes(data.filter((j: JobType, i: number, a: JobType[]) => a.findIndex((x) => x.id === j.id) === i)))
      .catch(() => {})
    fetch("/api/s1/trdbusiness")
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setBusinesses(data))
      .catch(() => {})
    fetch("/api/s1/trdgroup")
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setTrdgroups(data))
      .catch(() => {})
  }, [])

  const [sortField, setSortField] = useState<SortField>("name")
  const [sortDir,   setSortDir]   = useState<"asc" | "desc">("asc")
  const [page,      setPage]      = useState(1)
  const [pageSize,  setPageSizeLocal] = useState<number>(25)

  // ─── Fetch ───────────────────────────────────────────────────────────────────

  const fetchCustomers = useCallback(async (opts: {
    q?: string; sort?: string; dir?: "asc" | "desc"; pg?: number; limit?: number
  } = {}) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        q:      opts.q    ?? search,
        sort:   opts.sort ?? sortField,
        dir:    opts.dir  ?? sortDir,
        limit:  String(opts.limit ?? pageSize),
        offset: String(((opts.pg ?? page) - 1) * (opts.limit ?? pageSize)),
      })
      const res  = await fetch(`/api/customers?${params}`)
      const data = await res.json()
      setCustomers(data.customers)
      setTotal(data.total)
    } finally {
      setLoading(false)
    }
  }, [search, sortField, sortDir, page, pageSize])

  // ─── Handlers ────────────────────────────────────────────────────────────────

  function handleSearch(q: string) {
    setSearch(q); setPage(1); fetchCustomers({ q, pg: 1 })
  }

  function handleSort(key: string) {
    const field = key as SortField
    const dir: "asc" | "desc" = sortField === field && sortDir === "asc" ? "desc" : "asc"
    setSortField(field); setSortDir(dir); setPage(1)
    fetchCustomers({ sort: field, dir, pg: 1 })
  }

  function handlePageSize(n: number) {
    setPageSizeLocal(n); setPage(1)
    fetchCustomers({ limit: n, pg: 1 })
  }

  function handlePage(p: number) { setPage(p); fetchCustomers({ pg: p }) }

  function openEdit(c: CustomerRow) {
    setEditTarget(c); setDialogOpen(true)
  }

  async function handleDelete(id: number) {
    if (!confirm("Delete this customer?")) return
    setDeletingId(id)
    try {
      await fetch(`/api/customers/${id}`, { method: "DELETE" })
      await fetchCustomers()
    } finally {
      setDeletingId(null)
    }
  }

  async function handleGetKad(c: CustomerRow) {
    if (!c.afm) {
      setKadResult({ id: c.id, ok: false, msg: "Δεν υπάρχει ΑΦΜ για αυτόν τον πελάτη." })
      return
    }
    setKadLoadingId(c.id)
    setKadResult(null)
    try {
      const res = await saveCustomerKads(c.id, c.afm)
      if (res.ok) setKadResult({ id: c.id, ok: true, msg: `Αποθηκεύτηκαν ${res.saved} ΚΑΔ.` })
      else setKadResult({ id: c.id, ok: false, msg: res.error })
    } finally {
      setKadLoadingId(null)
    }
  }

  async function handleGetGeodata(c: CustomerRow) {
    if (!c.address && !c.city && !c.zip) {
      setGeoResult({ id: c.id, ok: false, msg: "Δεν υπάρχει διεύθυνση για αυτόν τον πελάτη." })
      return
    }
    setGeoLoadingId(c.id)
    setGeoResult(null)
    try {
      const geoAddr: { street?: string; postalCode?: string; city?: string } = {}
      if (c.address) geoAddr.street     = c.address
      if (c.zip)     geoAddr.postalCode = c.zip
      if (c.city)    geoAddr.city       = c.city
      const res = await saveCustomerGeodata(c.id, geoAddr)
      if (res.ok) {
        // Update in-place so map tab shows immediately without refetch
        setCustomers((prev) => prev.map((r) =>
          r.id === c.id ? { ...r, latitude: res.lat, longitude: res.lon } : r
        ))
        setGeoResult({ id: c.id, ok: true, msg: `Συντεταγμένες αποθηκεύτηκαν: ${res.lat.toFixed(5)}, ${res.lon.toFixed(5)}` })
      } else {
        setGeoResult({ id: c.id, ok: false, msg: res.error })
      }
    } finally {
      setGeoLoadingId(null)
    }
  }

  function handleOpenAddBranch(c: CustomerRow) {
    setBranchDialogCustomerId(c.id)
    setBranchDialogBranch(null)
    setBranchDialogOpen(true)
    setExpandedId(c.id)
  }

  function handleNewSurvey(c: CustomerRow) {
    const parts = [c.address, c.city, c.zip].filter(Boolean)
    const mainAddress = parts.length > 0 ? parts.join(", ") : null
    setSurveyCustomer({ id: c.id, name: c.name, branches: c.branches, mainAddress })
    setSurveyDialogOpen(true)
  }

  function handleBranchDialogClose() {
    const cid = branchDialogCustomerId
    setBranchDialogOpen(false)
    setBranchDialogBranch(null)
    if (cid) setBranchRefreshKeys((k) => ({ ...k, [cid]: (k[cid] ?? 0) + 1 }))
  }

  function handleEditBranch(customerId: number, branch: TrdBranchRow) {
    setBranchDialogCustomerId(customerId)
    setBranchDialogBranch(branch)
    setBranchDialogOpen(true)
  }

  function handleDialogClose() { setDialogOpen(false); fetchCustomers() }

  // ─── Cell renderer ───────────────────────────────────────────────────────────

  function cellContent(key: string, c: CustomerRow) {
    const muted = "text-[length:var(--fs-12)] text-[var(--muted-foreground)] truncate"
    const fg    = "text-[length:var(--fs-12)] text-[var(--foreground)] truncate"
    switch (key) {
      case "name":
        return (
          <div>
            <p className="text-[length:var(--fs-12)] font-semibold text-[var(--foreground)] truncate">{c.name ?? "—"}</p>
            {(c.code || c.trdr) && (
              <p className="text-[length:var(--fs-11)] font-mono text-[var(--muted-foreground)] truncate mt-0.5">
                {[c.code, c.trdr != null ? `#${c.trdr}` : null].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
        )
      case "afm":     return <span className={cn(muted, "font-mono")}>{c.afm ?? "—"}</span>
      case "city":    return <span className={fg}>{c.city ?? "—"}</span>
      case "phone01": return <span className={fg}>{c.phone01 ?? "—"}</span>
      case "email":   return <span className={fg}>{c.email ?? "—"}</span>
      case "isprosp":
        return (
          <Badge variant={c.isprosp ? "warning" : "info"}>{c.isprosp ? "Prospect" : "Customer"}</Badge>
        )
      case "trdr":    return <span className={cn(muted, "font-mono")}>{c.trdr ?? <span className="opacity-30">—</span>}</span>
      case "address": return <span className={fg}>{c.address ?? "—"}</span>
      case "zip":     return <span className={cn(muted, "font-mono")}>{c.zip ?? "—"}</span>
      case "country": return <span className={muted}>{countryName(c.country, countries) ?? "—"}</span>
      case "insdate": return <span className={muted}>{c.insdate ? new Date(c.insdate).toLocaleDateString() : "—"}</span>
      case "upddate": return <span className={muted}>{c.upddate ? new Date(c.upddate).toLocaleDateString() : "—"}</span>
      default:        return null
    }
  }

  const columns: DataColumn<CustomerRow>[] = COLUMNS.map((col) => ({
    key: col.key,
    label: col.label,
    sortable: col.sortable,
    defaultVisible: col.defaultVisible,
    alwaysVisible: col.alwaysVisible,
    width: DEFAULT_WIDTHS[col.key],
    render: (c) => cellContent(col.key, c),
    exportValue: (c) => {
      switch (col.key) {
        case "isprosp": return c.isprosp ? "Prospect" : "Customer"
        case "country": return countryName(c.country, countries) ?? ""
        case "insdate": return c.insdate ? new Date(c.insdate).toLocaleDateString() : ""
        case "upddate": return c.upddate ? new Date(c.upddate).toLocaleDateString() : ""
        default: {
          const v = (c as Record<string, unknown>)[col.key]
          return v == null ? "" : String(v)
        }
      }
    },
  }))

  const rowActions = (c: CustomerRow): RowAction<CustomerRow>[] => [
    { label: "Προβολή", icon: ExternalLink, onSelect: () => router.push(`/customers/${c.id}`) },
    { label: "Επεξεργασία", icon: Pencil, onSelect: () => openEdit(c) },
    { label: "Get KAD", icon: Tag, onSelect: () => handleGetKad(c) },
    { label: "Get Geodata", icon: MapPin, onSelect: () => handleGetGeodata(c) },
    { label: "Προσθήκη υποκαταστήματος", icon: Building2, onSelect: () => handleOpenAddBranch(c) },
    { label: "Νέο αρχείο", icon: Paperclip, onSelect: () => { setFileUploadCustomer(c); setExpandedId(c.id) } },
    { label: "Νέα έρευνα", icon: ClipboardList, onSelect: () => handleNewSurvey(c) },
    { label: "Διαγραφή", icon: Trash2, danger: true, separatorBefore: true, onSelect: () => handleDelete(c.id) },
  ]

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col gap-3">

      {kadResult && (
        <div className={cn("flex items-center gap-2 rounded-xl px-3 py-2.5 text-[length:var(--fs-12)]", kadResult.ok ? "bg-emerald-500/10" : "bg-red-500/10")}>
          {kadResult.ok ? <CheckCircle2 className="size-4 text-emerald-500 shrink-0" /> : <XCircle className="size-4 text-red-500 shrink-0" />}
          <span style={{ color: kadResult.ok ? "#16a34a" : "#dc2626" }}>{kadResult.msg}</span>
          <button className="ml-auto text-[length:var(--fs-10)] underline text-[var(--muted-foreground)]" onClick={() => setKadResult(null)}>dismiss</button>
        </div>
      )}

      {geoResult && (
        <div className={cn("flex items-center gap-2 rounded-xl px-3 py-2.5 text-[length:var(--fs-12)]", geoResult.ok ? "bg-emerald-500/10" : "bg-red-500/10")}>
          {geoResult.ok ? <CheckCircle2 className="size-4 text-emerald-500 shrink-0" /> : <XCircle className="size-4 text-red-500 shrink-0" />}
          <span style={{ color: geoResult.ok ? "#16a34a" : "#dc2626" }}>{geoResult.msg}</span>
          <button className="ml-auto text-[length:var(--fs-10)] underline text-[var(--muted-foreground)]" onClick={() => setGeoResult(null)}>dismiss</button>
        </div>
      )}

      <DataTable<CustomerRow>
        tableId="customers"
        columns={columns}
        rows={customers}
        getRowId={(c) => String(c.id)}
        selectable
        serverMode
        total={total}
        page={page}
        onPageChange={handlePage}
        sortBy={sortField}
        sortDir={sortDir}
        onSortChange={handleSort}
        onPageSizeChange={handlePageSize}
        loading={loading}
        searchValue={search}
        onSearchChange={handleSearch}
        searchPlaceholder="Αναζήτηση ονόματος, κωδικού, ΑΦΜ…"
        exportName="Πελάτες"
        exportFetch={async () => {
          const params = new URLSearchParams({ q: search, sort: sortField, dir: sortDir, limit: String(total || 10000), offset: "0" })
          const res = await fetch(`/api/customers?${params}`)
          const data = await res.json()
          return (data.customers ?? []) as CustomerRow[]
        }}
        emptyMessage="Δεν βρέθηκαν πελάτες"
        rowActions={rowActions}
        expanded={expandedId != null ? new Set([String(expandedId)]) : new Set()}
        onExpandedChange={(next) => { const arr = Array.from(next); setExpandedId(arr.length ? Number(arr[arr.length - 1]) : null) }}
        renderExpanded={(c) => (
          <ExpandedRow
            c={c} countries={countries} jobtypes={jobtypes} businesses={businesses} trdgroups={trdgroups}
            branchRefreshKey={branchRefreshKeys[c.id] ?? 0}
            fileRefreshKey={fileRefreshKeys[c.id] ?? 0}
            onAddBranch={() => { setBranchDialogCustomerId(c.id); setBranchDialogBranch(null); setBranchDialogOpen(true) }}
            onEditBranch={(b) => handleEditBranch(c.id, b)}
            onAddFile={() => setFileUploadCustomer(c)}
          />
        )}
        toolbar={
          <Btn variant="primary" size="md" onClick={() => { setEditTarget(null); setDialogOpen(true) }}>
            <Plus className="size-3.5" />
            Νέος πελάτης
          </Btn>
        }
      />

      <CustomerDialog
        open={dialogOpen}
        onClose={handleDialogClose}
        customer={editTarget}
      />

      {branchDialogOpen && branchDialogCustomerId != null && (
        <BranchDialog
          open={branchDialogOpen}
          onClose={handleBranchDialogClose}
          customerId={branchDialogCustomerId}
          branch={branchDialogBranch}
          countries={countries}
          jobtypes={jobtypes}
        />
      )}

      {fileUploadCustomer != null && (
        <CustomerFileUploadDialog
          open={fileUploadCustomer != null}
          onClose={() => {
            const cid = fileUploadCustomer.id
            setFileUploadCustomer(null)
            setFileRefreshKeys((k) => ({ ...k, [cid]: (k[cid] ?? 0) + 1 }))
          }}
          customerId={fileUploadCustomer.id}
          customerName={fileUploadCustomer.name}
        />
      )}

      <SiteSurveyDialog
        open={surveyDialogOpen}
        onClose={() => { setSurveyDialogOpen(false); setSurveyCustomer(null) }}
        onSaved={() => { setSurveyDialogOpen(false); setSurveyCustomer(null) }}
        customer={surveyCustomer ?? undefined}
        users={users}
      />
    </div>
  )
}
