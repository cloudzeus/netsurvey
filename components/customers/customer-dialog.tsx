"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import * as Dialog from "@radix-ui/react-dialog"
import { X, Loader2, ContactRound, AlertTriangle, Check, Building2, MapPin } from "lucide-react"
import { Btn } from "@/components/ui/btn"
import { geocodeAddress } from "@/app/actions/aeede"
import { cn } from "@/lib/utils"
import {
  Field, TextField as TextInput, NumberField as NumInput, DateField as DateInput,
  TextArea, Combobox, fieldInput,
} from "@/components/ui/form"

// ─── Types ─────────────────────────────────────────────────────────────────────

export type CustomerBranch = { id: number; name: string | null; code: string | null }

export type CustomerRow = {
  id: number
  trdr: number | null
  code: string | null
  name: string | null
  afm: string | null
  sotitle: string | null
  isprosp: number
  country: number | null
  address: string | null
  zip: string | null
  district: string | null
  city: string | null
  area: string | null
  latitude: number | null
  longitude: number | null
  phone01: string | null
  phone02: string | null
  jobtype: number | null
  jobtypetrd: string | null
  trdpgroup: number | null
  webpage: string | null
  email: string | null
  emailacc: string | null
  trdbusiness: number | null
  irsdata: string | null
  consent: boolean
  prjcs: number | null
  remark: string | null
  registrationDate: string | null
  numberOfEmployees: number | null
  gemiCode: string | null
  insdate: string | null
  upddate: string | null
  branches: CustomerBranch[]
}

export type Country     = { id: number; name: string }
export type JobType     = { id: number; name: string }
export type TrdBusiness = { id: number; name: string }
export type TrdGroup    = { id: number; name: string }

type FormState = Omit<CustomerRow, "id" | "insdate" | "upddate">

const EMPTY: FormState = {
  trdr: null, code: "", name: "", afm: "", sotitle: "",
  isprosp: 0, country: null, address: "", zip: "", district: "",
  city: "", area: "", latitude: null, longitude: null,
  phone01: "", phone02: "", jobtype: null, jobtypetrd: "",
  trdpgroup: null, webpage: "", email: "", emailacc: "",
  trdbusiness: null, irsdata: "", consent: false, prjcs: null, remark: "",
  registrationDate: null, numberOfEmployees: null, gemiCode: "",
  branches: [],
}

function rowToForm(c: CustomerRow): FormState {
  return {
    trdr: c.trdr, code: c.code ?? "", name: c.name ?? "",
    afm: c.afm ?? "", sotitle: c.sotitle ?? "",
    isprosp: c.isprosp, country: c.country, address: c.address ?? "",
    zip: c.zip ?? "", district: c.district ?? "", city: c.city ?? "",
    area: c.area ?? "", latitude: c.latitude, longitude: c.longitude,
    phone01: c.phone01 ?? "", phone02: c.phone02 ?? "",
    jobtype: c.jobtype, jobtypetrd: c.jobtypetrd ?? "",
    trdpgroup: c.trdpgroup, webpage: c.webpage ?? "",
    email: c.email ?? "", emailacc: c.emailacc ?? "",
    trdbusiness: c.trdbusiness, irsdata: c.irsdata ?? "",
    consent: c.consent, prjcs: c.prjcs, remark: c.remark ?? "",
    registrationDate: c.registrationDate ?? null,
    numberOfEmployees: c.numberOfEmployees ?? null,
    gemiCode: c.gemiCode ?? "",
    branches: c.branches,
  }
}

// ─── Section wrapper ─────────────────────────────────────────────────────────────

function Section({ title, children, color = "indigo" }: { title: string; children: React.ReactNode; color?: "indigo" | "violet" | "sky" | "emerald" }) {
  const accent: Record<string, string> = {
    indigo: "border-[var(--primary)] text-[var(--primary)]",
    violet: "border-violet-500 text-violet-700",
    sky:    "border-sky-500 text-sky-700",
    emerald:"border-emerald-500 text-emerald-700",
  }
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)]/50 p-4 space-y-3">
      <p className={cn("text-[length:var(--fs-10)] font-bold uppercase tracking-widest border-l-2 pl-2", accent[color])}>{title}</p>
      {children}
    </div>
  )
}

// ─── Dialog ────────────────────────────────────────────────────────────────────

type Tab = "general" | "details"

export function CustomerDialog({
  open, onClose, customer,
}: {
  open: boolean
  onClose: () => void
  customer?: CustomerRow | null
}) {
  const router   = useRouter()
  const isEdit   = !!customer
  const [form,   setForm]   = useState<FormState>(EMPTY)
  const [tab,    setTab]    = useState<Tab>("general")
  const [saving,       setSaving]      = useState(false)
  const [error,        setError]       = useState<string | null>(null)
  const [afmLooking,   setAfmLooking]  = useState(false)
  const [afmError,     setAfmError]    = useState<string | null>(null)
  const [geocoding,    setGeocoding]   = useState(false)
  const [geocodeError, setGeocodeError] = useState<string | null>(null)

  const [countries,         setCountries]        = useState<Country[]>([])
  const [countriesLoading,  setCountriesLoading] = useState(false)
  const [jobtypes,          setJobtypes]         = useState<JobType[]>([])
  const [jobtypesLoading,   setJobtypesLoading]  = useState(false)
  const [businesses,        setBusinesses]        = useState<TrdBusiness[]>([])
  const [businessesLoading, setBusinessesLoading] = useState(false)
  const [trdgroups,         setTrdgroups]         = useState<TrdGroup[]>([])
  const [trdgroupsLoading,  setTrdgroupsLoading]  = useState(false)

  useEffect(() => {
    setForm(customer ? rowToForm(customer) : EMPTY)
    setError(null)
    setTab("general")
  }, [customer, open])

  useEffect(() => {
    if (!open || countries.length > 0) return
    setCountriesLoading(true)
    fetch("/api/s1/countries")
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setCountries(data))
      .catch(() => {})
      .finally(() => setCountriesLoading(false))
  }, [open, countries.length])

  useEffect(() => {
    if (!open || jobtypes.length > 0) return
    setJobtypesLoading(true)
    fetch("/api/s1/jobtypes")
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setJobtypes(data.filter((j: JobType, i: number, a: JobType[]) => a.findIndex((x) => x.id === j.id) === i)))
      .catch(() => {})
      .finally(() => setJobtypesLoading(false))
  }, [open, jobtypes.length])

  useEffect(() => {
    if (!open || businesses.length > 0) return
    setBusinessesLoading(true)
    fetch("/api/s1/trdbusiness")
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setBusinesses(data))
      .catch(() => {})
      .finally(() => setBusinessesLoading(false))
  }, [open, businesses.length])

  useEffect(() => {
    if (!open || trdgroups.length > 0) return
    setTrdgroupsLoading(true)
    fetch("/api/s1/trdgroup")
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setTrdgroups(data))
      .catch(() => {})
      .finally(() => setTrdgroupsLoading(false))
  }, [open, trdgroups.length])

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleGeocode(components: { street?: string; houseNumber?: string; postalCode?: string; city?: string }) {
    setGeocoding(true)
    setGeocodeError(null)
    const result = await geocodeAddress(components)
    if (result.ok) {
      setForm((f) => ({ ...f, latitude: result.lat, longitude: result.lon }))
    } else {
      setGeocodeError(result.error)
    }
    setGeocoding(false)
  }

  async function handleAfmLookup() {
    const afm = form.afm?.trim()
    if (!afm) return
    setAfmLooking(true)
    setAfmError(null)
    try {
      const res = await fetch(`/api/s1/afm-lookup?afm=${encodeURIComponent(afm)}`)
      const data = await res.json()
      if (!res.ok) { setAfmError(data.error ?? "Lookup failed"); return }
      setForm((f) => ({
        ...f,
        ...(data.name             && !f.name             ? { name:             data.name             } : {}),
        ...(data.sotitle          && !f.sotitle          ? { sotitle:          data.sotitle          } : {}),
        ...(data.address          && !f.address          ? { address:          data.address          } : {}),
        ...(data.city             && !f.city             ? { city:             data.city             } : {}),
        ...(data.zip              && !f.zip              ? { zip:              data.zip              } : {}),
        ...(data.irsdata          && !f.irsdata          ? { irsdata:          data.irsdata          } : {}),
        ...(data.registrationDate && !f.registrationDate ? { registrationDate: data.registrationDate } : {}),
      }))
      // auto-geocode using raw components from AADE response
      if (data._street || data.zip || data.city) {
        handleGeocode({
          street:      data._street      ?? undefined,
          houseNumber: data._houseNumber ?? undefined,
          postalCode:  data.zip          ?? undefined,
          city:        data.city         ?? undefined,
        })
      }
    } catch {
      setAfmError("Network error")
    } finally {
      setAfmLooking(false)
    }
  }


  async function handleSave() {
    if (!form.name?.trim()) { setError("Name is required"); setTab("general"); return }
    setSaving(true)
    setError(null)
    try {
      const url    = isEdit ? `/api/customers/${customer!.id}` : "/api/customers"
      const res    = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error ?? "Save failed")
      }
      router.refresh()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "general", label: "General" },
    { key: "details", label: "Details" },
  ]

  return (
    <Dialog.Root open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 w-full max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-2xl animate-in fade-in zoom-in-95 duration-200 flex flex-col overflow-hidden focus:outline-none max-h-[90vh]">

          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)] flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="size-8 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center flex-shrink-0">
                <ContactRound className="size-4 text-[var(--primary)]" />
              </div>
              <div>
                <Dialog.Title className="text-sm font-bold text-[var(--foreground)]">
                  {isEdit ? "Edit customer" : "New customer"}
                </Dialog.Title>
                <Dialog.Description className="text-[length:var(--fs-11)] text-[var(--muted-foreground)] mt-0.5 font-mono">
                  {isEdit ? `TRDR: ${customer?.trdr ?? "local only"}` : "Fill in details and save"}
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close className="size-8 rounded-xl flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors">
              <X className="size-4" />
            </Dialog.Close>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-[var(--border)] px-6 flex-shrink-0">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={cn(
                  "py-2.5 px-1 mr-6 text-sm font-semibold border-b-2 -mb-px transition-colors",
                  tab === t.key
                    ? "border-[var(--primary)] text-[var(--foreground)]"
                    : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Body */}
          <div className="overflow-y-auto px-6 py-5 space-y-5">

            {/* ── Tab: General ── */}
            {tab === "general" && (
              <>
                {/* Name – prominent hero field */}
                <div className="rounded-xl border-2 border-[var(--primary)]/30 bg-[var(--primary)]/5 px-4 pt-3 pb-4">
                  <label className="block text-[length:var(--fs-10)] font-bold uppercase tracking-wider mb-1.5 text-[var(--primary)]">Name *</label>
                  <input
                    type="text"
                    value={form.name ?? ""}
                    onChange={(e) => set("name", e.target.value)}
                    placeholder="Company or customer name"
                    className="w-full bg-transparent text-[length:var(--fs-12)] font-semibold text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)] focus:outline-none"
                  />
                </div>

                {/* Type toggle */}
                <div>
                  <p className="text-[length:var(--fs-10)] font-bold uppercase tracking-wider mb-2 text-[var(--foreground)]/60">Type</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => set("isprosp", 0)}
                      className={cn(
                        "flex-1 rounded-lg px-3 py-2 text-[length:var(--fs-12)] font-semibold border transition-all",
                        form.isprosp === 0
                          ? "bg-[var(--primary-light)] border-[var(--primary)] text-[var(--primary)]"
                          : "border-[var(--border-strong)] text-[var(--muted-foreground)] hover:border-[var(--primary)]/40 hover:text-[var(--foreground)]"
                      )}
                    >
                      Customer
                    </button>
                    <button
                      type="button"
                      onClick={() => set("isprosp", 1)}
                      className={cn(
                        "flex-1 rounded-lg px-3 py-2 text-[length:var(--fs-12)] font-semibold border transition-all",
                        form.isprosp === 1
                          ? "bg-amber-50 border-amber-400 text-amber-700"
                          : "border-[var(--border-strong)] text-[var(--muted-foreground)] hover:border-amber-400/60 hover:text-amber-700"
                      )}
                    >
                      Prospect
                    </button>
                  </div>
                </div>

                <Section title="Identity" color="indigo">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Code">
                      <TextInput value={form.code ?? ""} onChange={(v) => set("code", v)} />
                    </Field>
                    <Field label="AFM (VAT)">
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={form.afm ?? ""}
                          onChange={(e) => { set("afm", e.target.value); setAfmError(null) }}
                          placeholder="e.g. 123456789"
                          className={cn(fieldInput, "flex-1")}
                        />
                        <button
                          type="button"
                          onClick={handleAfmLookup}
                          disabled={!form.afm?.trim() || afmLooking}
                          title="Lookup company info from AADE"
                          className="flex-shrink-0 flex items-center gap-1.5 rounded-lg border border-[var(--primary)]/40 bg-[var(--primary-light)] px-2.5 text-[length:var(--fs-11)] font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/15 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          {afmLooking
                            ? <Loader2 className="size-3 animate-spin" />
                            : <Building2 className="size-3" />}
                          {afmLooking ? "…" : "AADE"}
                        </button>
                      </div>
                      {afmError && (
                        <p className="mt-1 text-[length:var(--fs-10)] text-[var(--danger)]">{afmError}</p>
                      )}
                    </Field>
                    <Field label="SO Title" full>
                      <TextInput value={form.sotitle ?? ""} onChange={(v) => set("sotitle", v)} />
                    </Field>
                  </div>
                  <input type="hidden" value={form.trdr ?? ""} onChange={(e) => set("trdr", e.target.value === "" ? null : Number(e.target.value))} />
                </Section>

                <Section title="Address" color="sky">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Address" full>
                      <TextInput value={form.address ?? ""} onChange={(v) => set("address", v)} />
                    </Field>
                    <Field label="City">
                      <TextInput value={form.city ?? ""} onChange={(v) => set("city", v)} />
                    </Field>
                    <Field label="ZIP">
                      <TextInput value={form.zip ?? ""} onChange={(v) => set("zip", v)} />
                    </Field>
                    <Field label="District">
                      <TextInput value={form.district ?? ""} onChange={(v) => set("district", v)} />
                    </Field>
                    <Field label="Area">
                      <TextInput value={form.area ?? ""} onChange={(v) => set("area", v)} />
                    </Field>
                    <Field label="Country">
                      <Combobox
                        value={form.country}
                        onChange={(v) => set("country", v)}
                        items={countries}
                        loading={countriesLoading}
                        placeholder="Select country…"
                      />
                    </Field>
                  </div>
                </Section>

                <Section title="Contact" color="emerald">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Phone 01">
                      <TextInput value={form.phone01 ?? ""} onChange={(v) => set("phone01", v)} />
                    </Field>
                    <Field label="Phone 02">
                      <TextInput value={form.phone02 ?? ""} onChange={(v) => set("phone02", v)} />
                    </Field>
                    <Field label="Email">
                      <TextInput value={form.email ?? ""} onChange={(v) => set("email", v)} />
                    </Field>
                    <Field label="Email (accounting)">
                      <TextInput value={form.emailacc ?? ""} onChange={(v) => set("emailacc", v)} />
                    </Field>
                    <Field label="Webpage" full>
                      <TextInput value={form.webpage ?? ""} onChange={(v) => set("webpage", v)} placeholder="https://" />
                    </Field>
                  </div>
                </Section>
              </>
            )}

            {/* ── Tab: Details ── */}
            {tab === "details" && (
              <>
                <Section title="Classification" color="violet">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Job Type">
                      <Combobox
                        value={form.jobtype}
                        onChange={(v) => set("jobtype", v)}
                        items={jobtypes}
                        loading={jobtypesLoading}
                        placeholder="Select job type…"
                      />
                    </Field>
                    <Field label="Job Type TRD">
                      <TextInput value={form.jobtypetrd ?? ""} onChange={(v) => set("jobtypetrd", v)} />
                    </Field>
                    <Field label="TRD Group">
                      <Combobox
                        value={form.trdpgroup}
                        onChange={(v) => set("trdpgroup", v)}
                        items={trdgroups}
                        loading={trdgroupsLoading}
                        placeholder="Select group…"
                      />
                    </Field>
                    <Field label="TRD Business">
                      <Combobox
                        value={form.trdbusiness}
                        onChange={(v) => set("trdbusiness", v)}
                        items={businesses}
                        loading={businessesLoading}
                        placeholder="Select business…"
                      />
                    </Field>
                    <Field label="IRS Data">
                      <TextInput value={form.irsdata ?? ""} onChange={(v) => set("irsdata", v)} />
                    </Field>
                    <Field label="PRJCS">
                      <NumInput value={form.prjcs} onChange={(v) => set("prjcs", v)} />
                    </Field>
                    <Field label="Registration Date">
                      <DateInput value={form.registrationDate} onChange={(v) => set("registrationDate", v)} />
                    </Field>
                    <Field label="Employees">
                      <NumInput value={form.numberOfEmployees} onChange={(v) => set("numberOfEmployees", v)} placeholder="e.g. 50" />
                    </Field>
                    <Field label="GEMI Code" full>
                      <TextInput value={form.gemiCode ?? ""} onChange={(v) => set("gemiCode", v)} placeholder="e.g. 123456789000" />
                    </Field>
                  </div>
                </Section>

                <Section title="Location" color="sky">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Latitude">
                      <div className="relative">
                        <NumInput value={form.latitude} onChange={(v) => set("latitude", v)} placeholder="e.g. 37.9838" />
                        {geocoding && <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 size-3 animate-spin text-sky-600" />}
                      </div>
                    </Field>
                    <Field label="Longitude">
                      <div className="relative">
                        <NumInput value={form.longitude} onChange={(v) => set("longitude", v)} placeholder="e.g. 23.7275" />
                        {geocoding && <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 size-3 animate-spin text-sky-600" />}
                      </div>
                    </Field>
                  </div>
                  <button
                    type="button"
                    disabled={geocoding || (!form.address && !form.city && !form.zip)}
                    onClick={() => handleGeocode({
                      street:     form.address?.split(" ").slice(0, -1).join(" ") || form.address || undefined,
                      postalCode: form.zip     || undefined,
                      city:       form.city    || undefined,
                    })}
                    className="flex items-center gap-1.5 rounded-lg border border-sky-500/50 bg-sky-50 px-2.5 py-1.5 text-[length:var(--fs-11)] font-semibold text-sky-700 hover:bg-sky-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {geocoding ? <Loader2 className="size-3 animate-spin" /> : <MapPin className="size-3" />}
                    {geocoding ? "Locating…" : "Get coordinates from address"}
                  </button>
                  {geocodeError && <p className="text-[length:var(--fs-10)] text-[var(--danger)]">{geocodeError}</p>}
                </Section>

                <Section title="Other" color="emerald">
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => set("consent", !form.consent)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[length:var(--fs-12)] font-medium border transition-all w-full",
                        form.consent
                          ? "bg-emerald-50 border-emerald-500 text-emerald-700"
                          : "border-[var(--border-strong)] text-[var(--muted-foreground)] hover:border-emerald-500/40"
                      )}
                    >
                      <div className={cn("size-4 rounded flex items-center justify-center border-2 transition-all flex-shrink-0",
                        form.consent ? "bg-emerald-500 border-emerald-500" : "border-[var(--muted-foreground)]/40"
                      )}>
                        {form.consent && <Check className="size-2.5 text-white" strokeWidth={3} />}
                      </div>
                      Consent given
                    </button>
                    <Field label="Remark">
                      <TextArea value={form.remark ?? ""} onChange={(v) => set("remark", v)} rows={4} />
                    </Field>
                  </div>
                </Section>
              </>
            )}

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--destructive)]/30 bg-[var(--destructive)]/5 px-4 py-3">
                <AlertTriangle className="size-4 text-[var(--destructive)] flex-shrink-0 mt-0.5" />
                <p className="text-xs text-[var(--destructive)]">{error}</p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex flex-col gap-2 px-6 py-4 border-t border-[var(--border)] flex-shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-2.5 ml-auto">
                <Btn variant="ghost" size="md" onClick={onClose}>Cancel</Btn>
                <Btn variant="primary" size="md" onClick={handleSave} disabled={saving}>
                  {saving && <Loader2 className="size-3.5 animate-spin" />}
                  {saving ? "Saving…" : isEdit ? "Save changes" : "Create customer"}
                </Btn>
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
