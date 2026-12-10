"use client"
// Compliance panel for a survey's expanded detail: lists COMPLIANCE requirements
// with a completion toggle (completing one snapshots a scored version) and shows
// the scored version history. Self-hides when there is no compliance content.
import { useEffect, useState, useCallback } from "react"
import { Loader2, ShieldCheck, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"
import { ComplianceHistory, type ComplianceVersionRow } from "@/components/audit/compliance-history"

type Req = { id: number; section: string; title: string; completedAt: string | null }

export function CompliancePanel({ surveyId }: { surveyId: number }) {
  const [reqs, setReqs] = useState<Req[] | null>(null)
  const [versions, setVersions] = useState<ComplianceVersionRow[]>([])
  const [busy, setBusy] = useState<number | null>(null)
  const [analysis, setAnalysis] = useState<string | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [aiErr, setAiErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [r, v] = await Promise.all([
      fetch(`/api/site-surveys/${surveyId}/requirements`).then((x) => (x.ok ? x.json() : [])),
      fetch(`/api/site-surveys/${surveyId}/compliance-versions`).then((x) => (x.ok ? x.json() : [])),
    ])
    setReqs((r as Req[]).filter((x) => x.section === "COMPLIANCE"))
    setVersions(v as ComplianceVersionRow[])
  }, [surveyId])

  useEffect(() => { load() }, [load])

  async function toggle(req: Req) {
    setBusy(req.id)
    try {
      await fetch(`/api/site-surveys/${surveyId}/requirements/${req.id}/complete`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: req.completedAt == null }),
      })
      await load()
    } finally { setBusy(null) }
  }

  async function analyze() {
    setAnalyzing(true); setAiErr(null)
    try {
      const res = await fetch(`/api/site-surveys/${surveyId}/compliance-analysis`, { method: "POST" })
      const data = await res.json()
      if (!res.ok) setAiErr(data?.error ?? "Αποτυχία ανάλυσης")
      else setAnalysis(data.analysis as string)
    } catch (e) {
      setAiErr(String(e))
    } finally { setAnalyzing(false) }
  }

  if (reqs === null) return null
  if (reqs.length === 0 && versions.length === 0) return null

  return (
    <div className="mt-3 space-y-3">
      {reqs.length > 0 && (
        <div className="rounded-lg border bg-card p-3">
          <div className="mb-2 flex items-center gap-2">
            <ShieldCheck className="size-4 text-primary" strokeWidth={1.5} />
            <span className="text-sm font-semibold">Συμμόρφωση — απαιτήσεις</span>
            <span className="ml-auto text-[length:var(--fs-11)] text-muted-foreground">
              {reqs.filter((r) => r.completedAt).length}/{reqs.length} ολοκληρωμένα
            </span>
          </div>
          <ul className="space-y-1.5">
            {reqs.map((r) => (
              <li key={r.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={r.completedAt != null}
                  disabled={busy === r.id}
                  onChange={() => toggle(r)}
                  className="size-4 shrink-0 rounded accent-[var(--primary)]"
                  title={r.completedAt ? "Ολοκληρωμένο — κλικ για αναίρεση" : "Σήμανση ως ολοκληρωμένο (δημιουργεί version)"}
                />
                <span
                  className={cn("flex-1 truncate text-xs", r.completedAt && "text-muted-foreground line-through")}
                  title={r.title}
                >
                  {r.title}
                </span>
                {busy === r.id && <Loader2 className="size-3.5 animate-spin shrink-0" />}
              </li>
            ))}
          </ul>
        </div>
      )}
      <ComplianceHistory versions={versions} />

      <div className="rounded-lg border bg-card p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">Ανάλυση & επεξήγηση (DeepSeek)</span>
          <button
            onClick={analyze}
            disabled={analyzing}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[length:var(--fs-11)] font-semibold transition-colors disabled:opacity-50"
            style={{ background: "var(--primary)", color: "#fff" }}
          >
            {analyzing ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
            {analyzing ? "Ανάλυση…" : analysis ? "Επανάληψη" : "Ανάλυση συμμόρφωσης"}
          </button>
        </div>
        {aiErr && <p className="mt-2 text-xs text-rose-600">{aiErr}</p>}
        {analysis && (
          <div className="mt-2 whitespace-pre-wrap text-xs leading-relaxed" style={{ color: "var(--foreground)" }}>
            {analysis}
          </div>
        )}
        {!analysis && !aiErr && !analyzing && (
          <p className="mt-1 text-[length:var(--fs-11)] text-muted-foreground">
            Εξήγηση της εικόνας συμμόρφωσης + ιεραρχημένο πλάνο αποκατάστασης για τα κενά NIS2 & ISO 27001.
          </p>
        )}
      </div>
    </div>
  )
}
