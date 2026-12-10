"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ChevronRight, Plus, Trash2, Loader2, Check, X,
  Wifi, WifiOff, Star, Building2, Link2, Upload, ImageOff,
} from "lucide-react"
import { cn } from "@/lib/utils"
import Image from "next/image"

// ─── Types ────────────────────────────────────────────────────────────────────


interface CompanySettings {
  id: string
  companyName: string
  companyLogo: string | null
  address: string | null
  city: string | null
  zip: string | null
  country: string | null
  phone: string | null
  email: string | null
  website: string | null
  taxId: string | null
  taxOffice: string | null
}


// ─── Small helpers ────────────────────────────────────────────────────────────

function Field({
  label, value, onChange, type = "text", placeholder, required, mono,
}: {
  label: string; value: string; onChange: (v: string) => void
  type?: string; placeholder?: string; required?: boolean; mono?: boolean
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
        {label}{required && <span className="text-[var(--destructive)] ml-0.5">*</span>}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          "w-full rounded-md border border-[var(--input)] bg-[var(--background)] px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-[var(--ring)]",
          mono && "font-mono"
        )}
      />
    </div>
  )
}

function SectionHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-sm font-semibold text-[var(--foreground)]">{title}</h2>
      <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{description}</p>
    </div>
  )
}

// ─── Connection accordion row ─────────────────────────────────────────────────


// ─── Company info form ────────────────────────────────────────────────────────

function CompanyForm({ initial }: { initial: CompanySettings }) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [logo, setLogo] = useState<string | null>(initial.companyLogo ?? null)
  const [logoUploading, setLogoUploading] = useState(false)
  const [logoError, setLogoError] = useState<string | null>(null)
  const [form, setForm] = useState({
    companyName: initial.companyName ?? "",
    address:     initial.address    ?? "",
    city:        initial.city       ?? "",
    zip:         initial.zip        ?? "",
    country:     initial.country    ?? "",
    phone:       initial.phone      ?? "",
    email:       initial.email      ?? "",
    website:     initial.website    ?? "",
    taxId:       initial.taxId      ?? "",
    taxOffice:   initial.taxOffice  ?? "",
  })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function set(key: keyof typeof form, val: string) {
    setForm((f) => ({ ...f, [key]: val }))
    setSaved(false)
  }

  async function uploadLogo(file: File) {
    setLogoUploading(true); setLogoError(null)
    try {
      const fd = new FormData()
      fd.append("logo", file)
      const res = await fetch("/api/settings/company/logo", { method: "POST", body: fd })
      if (!res.ok) {
        const body = await res.json() as { error?: string }
        throw new Error(body.error ?? "Upload failed")
      }
      const { url } = await res.json() as { url: string }
      setLogo(url)
    } catch (e: any) {
      setLogoError(e.message)
    } finally {
      setLogoUploading(false)
    }
  }

  async function removeLogo() {
    setLogoError(null)
    try {
      await fetch("/api/settings/company/logo", { method: "DELETE" })
      setLogo(null)
    } catch {
      setLogoError("Failed to remove logo")
    }
  }

  async function save() {
    setSaving(true); setError(null); setSaved(false)
    try {
      const res = await fetch("/api/settings/company", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      if (!res.ok) throw new Error("Failed to save")
      setSaved(true)
      router.refresh()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-5 space-y-4">
      <SectionHeader
        title="Company Information"
        description="This data is used in reports, invoices, and the application header."
      />

      {/* Logo upload */}
      <div>
        <p className="block text-[length:var(--fs-11)] font-medium text-[var(--muted-foreground)] mb-2">Company Logo</p>
        <div className="flex items-center gap-4">
          <div className="relative size-16 rounded-lg border border-[var(--border)] bg-[var(--muted)] flex items-center justify-center overflow-hidden flex-shrink-0">
            {logo ? (
              <Image src={logo} alt="Company logo" fill className="object-contain p-1" unoptimized />
            ) : (
              <ImageOff className="size-6 text-[var(--muted-foreground)]" />
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={logoUploading}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-3 py-1.5 text-xs hover:bg-[var(--muted)] transition-colors disabled:opacity-50"
              >
                {logoUploading ? <Loader2 className="size-3 animate-spin" /> : <Upload className="size-3" />}
                {logo ? "Replace logo" : "Upload logo"}
              </button>
              {logo && (
                <button
                  type="button"
                  onClick={removeLogo}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-3 py-1.5 text-xs hover:text-[var(--destructive)] transition-colors"
                >
                  <X className="size-3" /> Remove
                </button>
              )}
            </div>
            <p className="text-[length:var(--fs-10)] text-[var(--muted-foreground)]">PNG, JPG, SVG or WebP — max 5 MB</p>
            {logoError && <p className="text-[length:var(--fs-10)] text-[var(--destructive)]">{logoError}</p>}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(f); e.target.value = "" }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Field label="Company Name" value={form.companyName} onChange={(v) => set("companyName", v)} placeholder="Acme S.A." required />
        </div>
        <div className="col-span-2">
          <Field label="Address" value={form.address} onChange={(v) => set("address", v)} placeholder="123 Main Street" />
        </div>
        <Field label="City"    value={form.city}    onChange={(v) => set("city", v)}    placeholder="Athens" />
        <Field label="ZIP"     value={form.zip}     onChange={(v) => set("zip", v)}     placeholder="10431" />
        <Field label="Country" value={form.country} onChange={(v) => set("country", v)} placeholder="Greece" />
        <Field label="Phone"   value={form.phone}   onChange={(v) => set("phone", v)}   placeholder="+30 210 0000000" />
        <Field label="Email"   value={form.email}   onChange={(v) => set("email", v)}   placeholder="info@company.gr" type="email" />
        <Field label="Website" value={form.website} onChange={(v) => set("website", v)} placeholder="https://company.gr" />
        <Field label="Tax ID (AFM)"  value={form.taxId}    onChange={(v) => set("taxId", v)}    placeholder="012345678" mono />
        <Field label="Tax Office (DOY)" value={form.taxOffice} onChange={(v) => set("taxOffice", v)} placeholder="ΔΟΥ Αθηνών" />
      </div>

      {error && (
        <p className="text-xs text-[var(--destructive)] bg-[var(--destructive)]/5 border border-[var(--destructive)]/30 rounded-md px-3 py-2">{error}</p>
      )}

      <div className="flex items-center justify-between pt-1">
        {saved ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
            <Check className="size-3.5" /> Saved
          </span>
        ) : <span />}
        <button
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-md bg-[var(--primary)] px-4 py-1.5 text-xs font-medium text-[var(--primary-foreground)] hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {saving && <Loader2 className="size-3 animate-spin" />}
          Save company info
        </button>
      </div>
    </div>
  )
}

// ─── Main client component ────────────────────────────────────────────────────

export function SettingsClient({
  initialCompany,
}: {
  initialCompany: CompanySettings
}) {
  return (
    <div className="space-y-8">
      {/* ── Company Information ──────────────────────────────────────── */}
      <CompanyForm initial={initialCompany} />
    </div>
  )
}
