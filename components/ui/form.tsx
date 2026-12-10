"use client"

/**
 * Shared, light-theme, data-type-aware form controls.
 * One control per data type so every modal looks and behaves the same:
 * text, number, date, textarea, enum (SelectField), foreign-key (Combobox),
 * boolean (Switch), binary choice (Segmented).
 */

import { useState, useRef, useEffect, type ReactNode } from "react"
import { Search, Check, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

// Shared control styling — warm light theme, navy focus ring.
export const fieldInput =
  "w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--foreground)] px-3 py-2 text-[length:var(--fs-13)] leading-5 outline-none transition-[border-color,box-shadow] placeholder:text-[var(--foreground-subtle)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[color:color-mix(in_srgb,var(--primary)_18%,transparent)] disabled:opacity-50 disabled:cursor-not-allowed"

// ─── Field shell ────────────────────────────────────────────────────────────────

export function Field({ label, required, hint, error, full, children }: {
  label?: string
  required?: boolean
  hint?: string
  error?: string | null
  full?: boolean
  children: ReactNode
}) {
  return (
    <div className={cn("space-y-1.5", full && "col-span-full")}>
      {label && (
        <label className="block text-[length:var(--fs-11)] font-semibold uppercase tracking-wide text-[var(--foreground-muted)]">
          {label}{required && <span className="text-[var(--danger)] ml-0.5">*</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="text-[length:var(--fs-11)] text-[var(--foreground-subtle)]">{hint}</p>}
      {error && <p className="text-[length:var(--fs-11)] text-[var(--danger)]">{error}</p>}
    </div>
  )
}

// ─── Text / number / date / textarea ──────────────────────────────────────────────

export function TextField({ value, onChange, placeholder, type = "text", disabled, autoFocus, onBlur }: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: "text" | "email" | "tel" | "url" | "password"
  disabled?: boolean
  autoFocus?: boolean
  onBlur?: () => void
}) {
  return (
    <input type={type} value={value} placeholder={placeholder} disabled={disabled}
      autoFocus={autoFocus} onBlur={onBlur}
      onChange={e => onChange(e.target.value)} className={fieldInput} />
  )
}

export function NumberField({ value, onChange, placeholder, min, max, disabled }: {
  value: number | null
  onChange: (v: number | null) => void
  placeholder?: string
  min?: number
  max?: number
  disabled?: boolean
}) {
  return (
    <input type="number" value={value ?? ""} placeholder={placeholder} min={min} max={max} disabled={disabled}
      inputMode="numeric"
      onChange={e => onChange(e.target.value === "" ? null : Number(e.target.value))}
      className={fieldInput} />
  )
}

export function DateField({ value, onChange, disabled }: {
  value: string | null
  onChange: (v: string | null) => void
  disabled?: boolean
}) {
  return (
    <input type="date" value={value ? value.slice(0, 10) : ""} disabled={disabled}
      onChange={e => onChange(e.target.value || null)} className={fieldInput} />
  )
}

export function TextArea({ value, onChange, placeholder, rows = 3, disabled }: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
  disabled?: boolean
}) {
  return (
    <textarea value={value} placeholder={placeholder} rows={rows} disabled={disabled}
      onChange={e => onChange(e.target.value)} className={cn(fieldInput, "resize-y")} />
  )
}

// ─── Enum select (native, styled) ─────────────────────────────────────────────────

export function SelectField<V extends string>({ value, onChange, options, disabled }: {
  value: V
  onChange: (v: V) => void
  options: { value: V; label: string }[]
  disabled?: boolean
}) {
  return (
    <div className="relative">
      <select value={value} disabled={disabled}
        onChange={e => onChange(e.target.value as V)}
        className={cn(fieldInput, "appearance-none pr-9 cursor-pointer")}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <ChevronDown className="size-4 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--foreground-subtle)]" />
    </div>
  )
}

// ─── Boolean switch ───────────────────────────────────────────────────────────────

export function Switch({ checked, onChange, label, disabled }: {
  checked: boolean
  onChange: (v: boolean) => void
  label?: string
  disabled?: boolean
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex items-center gap-2.5 text-[length:var(--fs-13)] text-[var(--foreground)] disabled:opacity-50">
      <span className="relative inline-flex h-5 w-9 flex-shrink-0 rounded-full transition-colors"
        style={{ background: checked ? "var(--primary)" : "var(--border-strong)" }}>
        <span className="absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform"
          style={{ transform: checked ? "translateX(18px)" : "translateX(2px)" }} />
      </span>
      {label}
    </button>
  )
}

// ─── Segmented (binary / few choices) ──────────────────────────────────────────────

export function Segmented<V extends string | number>({ value, onChange, options }: {
  value: V
  onChange: (v: V) => void
  options: { value: V; label: string; activeClass?: string }[]
}) {
  return (
    <div className="flex gap-2">
      {options.map(o => {
        const active = o.value === value
        return (
          <button key={String(o.value)} type="button" onClick={() => onChange(o.value)}
            className={cn(
              "flex-1 rounded-lg px-3 py-2 text-[length:var(--fs-12)] font-semibold border transition-colors",
              active
                ? o.activeClass ?? "bg-[var(--primary-light)] border-[var(--primary)] text-[var(--primary)]"
                : "border-[var(--border-strong)] text-[var(--foreground-muted)] hover:border-[var(--primary)]/40 hover:text-[var(--foreground)]"
            )}>
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

// ─── Searchable combobox (foreign keys / long option lists) ─────────────────────────

type ComboItem = { id: number; name: string }

export function Combobox({ value, onChange, items, loading, placeholder = "Επιλογή…", allowClear = true }: {
  value: number | null
  onChange: (v: number | null) => void
  items: ComboItem[]
  loading?: boolean
  placeholder?: string
  allowClear?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  const unique = Array.from(new Map(items.map(i => [i.id, i])).values())
  const selected = unique.find(i => i.id === value)
  const filtered = query ? unique.filter(i => i.name.toLowerCase().includes(query.toLowerCase())) : unique

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(v => !v)}
        className={cn(fieldInput, "flex items-center justify-between text-left cursor-pointer")}>
        <span className={cn("truncate", selected ? "text-[var(--foreground)]" : "text-[var(--foreground-subtle)]")}>
          {loading ? "Φόρτωση…" : selected ? selected.name : placeholder}
        </span>
        <Search className="size-3.5 flex-shrink-0 ml-2 text-[var(--foreground-subtle)]" />
      </button>

      {open && (
        <div className="absolute z-[60] top-[calc(100%+4px)] left-0 right-0 rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-lg overflow-hidden">
          <div className="p-1.5 border-b border-[var(--border)]">
            <input autoFocus type="text" value={query} onChange={e => setQuery(e.target.value)}
              placeholder="Αναζήτηση…"
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[length:var(--fs-12)] outline-none focus:border-[var(--primary)] text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)]" />
          </div>
          <div className="overflow-y-auto max-h-48">
            {allowClear && (
              <button type="button" onClick={() => { onChange(null); setOpen(false); setQuery("") }}
                className="w-full px-3 py-2 text-[length:var(--fs-12)] text-left hover:bg-[var(--muted)] text-[var(--foreground-muted)] transition-colors">
                — Κανένα
              </button>
            )}
            {filtered.map(item => (
              <button key={item.id} type="button"
                onClick={() => { onChange(item.id); setOpen(false); setQuery("") }}
                className="flex items-center gap-2 w-full px-3 py-2 text-[length:var(--fs-12)] text-left hover:bg-[var(--muted)] transition-colors">
                {value === item.id && <Check className="size-3.5 text-[var(--primary)] flex-shrink-0" />}
                <span className={cn("flex-1 text-[var(--foreground)] truncate", value === item.id && "font-semibold")}>{item.name}</span>
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="px-3 py-3 text-[length:var(--fs-12)] text-center text-[var(--foreground-muted)]">Κανένα αποτέλεσμα</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
