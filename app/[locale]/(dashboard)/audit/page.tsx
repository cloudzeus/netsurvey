import Link from "next/link"
import { db } from "@/lib/db"
import { ShieldCheck, FileCheck2 } from "lucide-react"
import {
  scoreNIS2, scoreISO27001, hasNIS2Answers, hasISO27001Answers,
  type AnswerMap, type ComplianceScore,
} from "@/lib/compliance-scoring"

export const metadata = { title: "Compliance Audits" }
export const dynamic = "force-dynamic"

// Compliance audits are site surveys that cover the COMPLIANCE section
// (NIS2, ISO 27001). `sections` is a JSON array of lowercase keys.

function ScoreBar({ s }: { s: ComplianceScore }) {
  return (
    <div className="rounded-lg border p-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[12px] font-semibold" style={{ color: "var(--foreground)" }}>
          {s.framework === "NIS2" ? "NIS2" : "ISO/IEC 27001"}
        </span>
        <span className="text-[16px] font-bold tabular-nums" style={{ color: s.color }}>{s.pct}%</span>
      </div>
      <div className="h-2 rounded-full overflow-hidden mb-2" style={{ background: "var(--muted)" }}>
        <div className="h-full rounded-full" style={{ width: `${s.pct}%`, background: s.color }} />
      </div>
      <p className="text-[11px] font-semibold" style={{ color: s.color }}>{s.band}</p>
      <p className="text-[11px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>{s.explanation}</p>
    </div>
  )
}

export default async function AuditPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params

  const [surveys, complianceQuestions] = await Promise.all([
    db.siteSurvey.findMany({
      orderBy: { date: "desc" },
      include: {
        customer: { select: { name: true } },
        results: { include: { question: { select: { key: true } } } },
      },
      take: 200,
    }),
    db.surveyQuestion.count({ where: { section: "COMPLIANCE", isActive: true } }),
  ])

  const audits = surveys
    .filter((s) => {
      const sections = Array.isArray(s.sections) ? (s.sections as unknown[]) : []
      return sections.map(String).includes("compliance")
    })
    .map((s) => {
      const answers: AnswerMap = {}
      for (const r of s.results) answers[r.question.key] = r.answerValue
      return {
        id: s.id,
        name: s.name,
        customerName: s.customer?.name ?? "—",
        date: s.date,
        status: s.status,
        nis2: hasNIS2Answers(answers) ? scoreNIS2(answers) : null,
        iso: hasISO27001Answers(answers) ? scoreISO27001(answers) : null,
      }
    })

  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "var(--foreground)" }}>
          Audit Συμμόρφωσης
        </h1>
        <p className="text-[12px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
          Έλεγχοι NIS2 &amp; ISO 27001 — {audits.length} έλεγχ{audits.length !== 1 ? "οι" : "ος"}
          {" · "}{complianceQuestions} ερωτήσεις στη βιβλιοθήκη συμμόρφωσης
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border p-4 flex items-start gap-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
          <ShieldCheck className="size-5 mt-0.5" style={{ color: "#60B0F8" }} strokeWidth={1.5} />
          <div>
            <p className="text-[14px] font-semibold" style={{ color: "var(--foreground)" }}>NIS2</p>
            <p className="text-[12px]" style={{ color: "var(--foreground-muted)" }}>
              Οδηγία (ΕΕ) 2022/2555 — μέτρα διαχείρισης κινδύνων κυβερνοασφάλειας.
            </p>
          </div>
        </div>
        <div className="rounded-lg border p-4 flex items-start gap-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
          <FileCheck2 className="size-5 mt-0.5" style={{ color: "#60B0F8" }} strokeWidth={1.5} />
          <div>
            <p className="text-[14px] font-semibold" style={{ color: "var(--foreground)" }}>ISO/IEC 27001</p>
            <p className="text-[12px]" style={{ color: "var(--foreground-muted)" }}>
              Σύστημα Διαχείρισης Ασφάλειας Πληροφοριών (ISMS) — Annex A controls.
            </p>
          </div>
        </div>
      </div>

      {audits.length === 0 ? (
        <div className="rounded-lg border px-4 py-10 text-center" style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}>
          Δεν υπάρχουν έλεγχοι συμμόρφωσης. Δημιουργήστε μια Έρευνα με τμήμα «Συμμόρφωση» από τους{" "}
          <Link href={`/${locale}/site-survey`} className="underline">Πελάτες / Έρευνες</Link>.
        </div>
      ) : (
        <div className="space-y-3">
          {audits.map((a) => (
            <div key={a.id} className="rounded-xl border p-4" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
              <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                <div>
                  <Link href={`/${locale}/site-survey`} className="text-[14px] font-semibold hover:underline" style={{ color: "var(--foreground)" }}>
                    {a.name}
                  </Link>
                  <p className="text-[11px]" style={{ color: "var(--foreground-muted)" }}>
                    {a.customerName} · {new Date(a.date).toLocaleDateString("el-GR")} · {a.status}
                  </p>
                </div>
              </div>
              {a.nis2 || a.iso ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {a.nis2 && <ScoreBar s={a.nis2} />}
                  {a.iso && <ScoreBar s={a.iso} />}
                </div>
              ) : (
                <p className="text-[12px]" style={{ color: "var(--foreground-muted)" }}>
                  Δεν έχουν καταχωρηθεί ακόμη απαντήσεις συμμόρφωσης για βαθμολόγηση.
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
