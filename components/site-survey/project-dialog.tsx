"use client"

import React, { useState, useEffect, useTransition } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import {
  X, Loader2, Check, ClipboardList, Globe, ShieldCheck, Bot, Cpu, FolderKanban,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Btn } from "@/components/ui/btn"
import { Field, TextField, TextArea, SelectField, Combobox } from "@/components/ui/form"

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ProjectRow {
  id: number
  name: string
  description: string | null
  customerId: number
  sections: string[]
  status: string
  type: string
  createdAt: string
  updatedAt: string
  customer: { id: number; name: string | null }
}

interface Props {
  open: boolean
  onClose: () => void
  project?: ProjectRow | null
  users: { id: string; name: string | null; email: string }[]
  customerOptions: { id: number; name: string | null }[]
  onSaved: () => void
}

// ─── Constants ────────────────────────────────────────────────────────────────

const SECTIONS = [
  { key: "hardware_network", label: "Υποδομή & Δίκτυα", icon: <Cpu className="size-3.5" strokeWidth={1.5} />, color: "bg-sky-50 text-sky-700 border-sky-200" },
  { key: "software",         label: "Λογισμικό",         icon: <ClipboardList className="size-3.5" strokeWidth={1.5} />, color: "bg-violet-50 text-violet-700 border-violet-200" },
  { key: "web_ecommerce",    label: "Web & E-commerce",   icon: <Globe className="size-3.5" strokeWidth={1.5} />, color: "bg-blue-50 text-blue-700 border-blue-200" },
  { key: "compliance",       label: "Συμμόρφωση",         icon: <ShieldCheck className="size-3.5" strokeWidth={1.5} />, color: "bg-rose-50 text-rose-700 border-rose-200" },
  { key: "iot_ai",           label: "IoT & AI",           icon: <Bot className="size-3.5" strokeWidth={1.5} />, color: "bg-teal-50 text-teal-700 border-teal-200" },
] as const

const STATUSES = [
  { value: "DRAFT",       label: "Πρόχειρο" },
  { value: "IN_PROGRESS", label: "Σε εξέλιξη" },
  { value: "COMPLETED",   label: "Ολοκληρώθηκε" },
  { value: "CANCELLED",   label: "Ακυρώθηκε" },
]

// ─── ProjectDialog ────────────────────────────────────────────────────────────

export function ProjectDialog({ open, onClose, project, customerOptions, onSaved }: Props) {
  const isEdit = Boolean(project)
  const [isPending, startTransition] = useTransition()

  const [name, setName]             = useState("")
  const [description, setDescription] = useState("")
  const [customerId, setCustomerId] = useState<number | null>(null)
  const [sections, setSections]     = useState<string[]>([])
  const [status, setStatus]         = useState("DRAFT")
  const [error, setError]           = useState<string | null>(null)

  useEffect(() => {
    if (project) {
      setName(project.name)
      setDescription(project.description ?? "")
      setCustomerId(project.customerId)
      setSections(project.sections)
      setStatus(project.status)
    } else {
      setName("")
      setDescription("")
      setCustomerId(null)
      setSections([])
      setStatus("DRAFT")
    }
    setError(null)
  }, [project, open])

  function toggleSection(key: string) {
    setSections(prev => prev.includes(key) ? prev.filter(s => s !== key) : [...prev, key])
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) { setError("Το όνομα είναι υποχρεωτικό"); return }
    if (!customerId) { setError("Επιλέξτε πελάτη"); return }
    setError(null)

    startTransition(async () => {
      try {
        const body = {
          name: name.trim(),
          description: description.trim() || null,
          customerId,
          sections,
          status,
          type: "PROJECT",
          date: new Date().toISOString(),
          surveyorId: "system",
          branchIds: [],
        }
        const res = await fetch(
          project ? `/api/site-surveys/${project.id}` : "/api/site-surveys",
          {
            method: project ? "PATCH" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        )
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          setError(data.error ?? "Κάτι πήγε στραβά")
          return
        }
        onSaved()
        onClose()
      } catch {
        setError("Σφάλμα δικτύου")
      }
    })
  }

  const customerItems = customerOptions.map(o => ({ id: o.id, name: o.name ?? `#${o.id}` }))

  return (
    <Dialog.Root open={open} onOpenChange={v => { if (!v) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-2xl animate-in fade-in zoom-in-95 duration-200 flex flex-col overflow-hidden focus:outline-none max-h-[90vh]">

          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)] flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="size-8 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center flex-shrink-0">
                <FolderKanban className="size-4 text-[var(--primary)]" />
              </div>
              <Dialog.Title className="text-sm font-bold text-[var(--foreground)]">
                {isEdit ? "Επεξεργασία Έργου" : "Νέο Έργο"}
              </Dialog.Title>
            </div>
            <Dialog.Close className="size-8 rounded-xl flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors">
              <X className="size-4" />
            </Dialog.Close>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 flex flex-col gap-4">
            <Field label="Όνομα Έργου" required>
              <TextField value={name} onChange={setName} placeholder="π.χ. Έργο Ψηφιακής Αναβάθμισης" />
            </Field>

            <Field label="Πελάτης" required>
              <Combobox value={customerId} onChange={setCustomerId} items={customerItems}
                placeholder="Επιλογή πελάτη…" allowClear={false} />
            </Field>

            <Field label="Περιγραφή">
              <TextArea value={description} onChange={setDescription} rows={3}
                placeholder="Σύντομη περιγραφή του έργου…" />
            </Field>

            <Field label="Ενότητες">
              <div className="flex flex-wrap gap-2">
                {SECTIONS.map(sec => {
                  const checked = sections.includes(sec.key)
                  return (
                    <button key={sec.key} type="button" onClick={() => toggleSection(sec.key)}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[length:var(--fs-11)] font-semibold border transition-all",
                        checked ? sec.color : "bg-transparent text-[var(--foreground-muted)] border-[var(--border-strong)] hover:border-[var(--primary)]/40"
                      )}>
                      {sec.icon}
                      {sec.label}
                      {checked && <Check className="size-2.5" strokeWidth={2.5} />}
                    </button>
                  )
                })}
              </div>
            </Field>

            <Field label="Κατάσταση">
              <SelectField value={status} onChange={setStatus} options={STATUSES} />
            </Field>

            {error && <p className="text-[length:var(--fs-12)] text-[var(--danger)]">{error}</p>}

            {/* Footer */}
            <div className="flex justify-end gap-2.5 pt-1">
              <Btn variant="ghost" size="md" type="button" onClick={onClose} disabled={isPending}>Ακύρωση</Btn>
              <Btn variant="primary" size="md" type="submit" disabled={isPending}>
                {isPending && <Loader2 className="size-3.5 animate-spin" />}
                {isEdit ? "Αποθήκευση" : "Δημιουργία"}
              </Btn>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
