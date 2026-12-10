import Link from "next/link"
import { db } from "@/lib/db"
import { ShieldCheck, FileCheck2, ClipboardCheck } from "lucide-react"
import {
  scoreNIS2, scoreISO27001, hasNIS2Answers, hasISO27001Answers,
  type AnswerMap, type ComplianceScore,
} from "@/lib/compliance-scoring"
import { PageHeader, KpiTile, EmptyState } from "@/components/admin/page"
import { Badge } from "@/components/ui/badge"
import { ComplianceHistory } from "@/components/audit/compliance-history"

export const metadata = { title: "Compliance Audits" }
export const dynamic = "force-dynamic"

// Compliance audits are site surveys that cover the COMPLIANCE section
// (NIS2, ISO 27001). `sections` is a JSON array of lowercase keys.

const STATUS_BADGE: Record<string, { label: string; variant: "success" | "info" | "warning" | "neutral" }> = {
  DRAFT:       { label: "Πρόχειρο", variant: "neutral" },
  SCHEDULED:   { label: "Προγραμματισμένη", variant: "info" },
  IN_PROGRESS: { label: "Σε εξέλιξη", variant: "info" },
  COMPLETED:   { label: "Ολοκληρώθηκε", variant: "success" },
  CANCELLED:   { label: "Ακυρώθηκε", variant: "neutral" },
}

function ScoreBar({ s }: { s: ComplianceScore }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-sm font-semibold">{s.framework === "NIS2" ? "NIS2" : "ISO/IEC 27001"}</span>
        <span className="text-base font-semibold tabular-nums" style={{ color: s.color }}>{s.pct}%</span>
      </div>
      <div className="mb-2 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full" style={{ width: `${s.pct}%`, background: s.color }} />
      </div>
      <p className="text-xs font-semibold" style={{ color: s.color }}>{s.band}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{s.explanation}</p>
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
        complianceVersions: {
          orderBy: { version: "asc" },
          include: { requirement: { select: { id: true, title: true, section: true } } },
        },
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
        versions: s.complianceVersions.map((v) => ({
          id: v.id, version: v.version,
          nis2Score: v.nis2Score, isoScore: v.isoScore,
          nis2Band: v.nis2Band, isoBand: v.isoBand,
          gaps: v.gaps, createdAt: v.createdAt,
          requirement: v.requirement,
        })),
      }
    })

  // KPI averages
  const nis2Scores = audits.map((a) => a.nis2?.pct).filter((n): n is number => n != null)
  const isoScores = audits.map((a) => a.iso?.pct).filter((n): n is number => n != null)
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0)

  return (
    <div className="space-y-4 w-full">
      <PageHeader
        title="Audit Συμμόρφωσης"
        description={`Έλεγχοι NIS2 & ISO 27001 · ${complianceQuestions} ερωτήσεις στη βιβλιοθήκη συμμόρφωσης`}
        icon={ShieldCheck}
      />

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        <KpiTile label="Έλεγχοι συμμόρφωσης" value={audits.length} icon={ClipboardCheck} tone="blue"
          hint="Έρευνες με τμήμα «Συμμόρφωση»" />
        <KpiTile label="Μέσος όρος NIS2" value={`${avg(nis2Scores)}%`} icon={ShieldCheck} tone="green"
          hint={`${nis2Scores.length} βαθμολογημένοι`} />
        <KpiTile label="Μέσος όρος ISO 27001" value={`${avg(isoScores)}%`} icon={FileCheck2} tone="violet"
          hint={`${isoScores.length} βαθμολογημένοι`} />
        <KpiTile label="Ερωτήσεις βιβλιοθήκης" value={complianceQuestions} icon={ClipboardCheck} tone="amber"
          hint="Ενεργές ερωτήσεις συμμόρφωσης" />
      </div>

      {/* Framework reference */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-start gap-3 rounded-lg border bg-card p-4">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.5} />
          <div>
            <p className="text-sm font-semibold">NIS2</p>
            <p className="text-xs text-muted-foreground">
              Οδηγία (ΕΕ) 2022/2555 — μέτρα διαχείρισης κινδύνων κυβερνοασφάλειας.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-lg border bg-card p-4">
          <FileCheck2 className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.5} />
          <div>
            <p className="text-sm font-semibold">ISO/IEC 27001</p>
            <p className="text-xs text-muted-foreground">
              Σύστημα Διαχείρισης Ασφάλειας Πληροφοριών (ISMS) — Annex A controls.
            </p>
          </div>
        </div>
      </div>

      {audits.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="Δεν υπάρχουν έλεγχοι συμμόρφωσης"
          description="Δημιουργήστε μια Έρευνα με τμήμα «Συμμόρφωση» για να εμφανιστεί εδώ."
          action={
            <Link href={`/${locale}/site-survey`} className="btn btn-primary btn-sm">Πελάτες / Έρευνες</Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {audits.map((a) => {
            const st = STATUS_BADGE[a.status] ?? { label: a.status, variant: "neutral" as const }
            return (
              <div key={a.id} className="rounded-lg border bg-card p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/${locale}/site-survey`} className="text-sm font-semibold hover:underline">
                      {a.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {a.customerName} · {new Date(a.date).toLocaleDateString("el-GR")}
                    </p>
                  </div>
                  <Badge variant={st.variant}>{st.label}</Badge>
                </div>
                {a.nis2 || a.iso ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {a.nis2 && <ScoreBar s={a.nis2} />}
                    {a.iso && <ScoreBar s={a.iso} />}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Δεν έχουν καταχωρηθεί ακόμη απαντήσεις συμμόρφωσης για βαθμολόγηση.
                  </p>
                )}
                <ComplianceHistory versions={a.versions} />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
