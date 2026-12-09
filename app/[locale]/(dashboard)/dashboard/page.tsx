import { db } from "@/lib/db"
import { auth } from "@/lib/auth"
import { format, subDays, startOfDay, startOfMonth, subMonths } from "date-fns"
import { el, enUS } from "date-fns/locale"
import Link from "next/link"
import { getTranslations, getLocale } from "next-intl/server"
import {
  Building2, ClipboardList, FileText, ArrowRight,
  ChevronRight, Plus, Users, Image,
  BarChart3, Trophy, MapPin, Clock,
  Zap, Search,
} from "lucide-react"

export const metadata = { title: "Dashboard" }
export const dynamic = "force-dynamic"

// ── Constants ────────────────────────────────────────────────────────────────

const SURVEY_STATUS = {
  DRAFT:       { key: "draft",       color: "#94a3b8" },
  SCHEDULED:   { key: "scheduled",   color: "#3b82f6" },
  IN_PROGRESS: { key: "in_progress", color: "#f59e0b" },
  COMPLETED:   { key: "completed",   color: "#16a34a" },
  CANCELLED:   { key: "cancelled",   color: "#ef4444" },
} as const

const PROPOSAL_STATUS = {
  DRAFT:    { key: "draft",    color: "#94a3b8" },
  SENT:     { key: "sent",     color: "#6366f1" },
  ACCEPTED: { key: "accepted", color: "#16a34a" },
  REJECTED: { key: "rejected", color: "#ef4444" },
} as const

// ── Sub-components ───────────────────────────────────────────────────────────

function Sparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null
  const max = Math.max(...values, 1)
  const W = 80
  const H = 28
  const pad = 2
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * W
      const y = H - pad - (v / max) * (H - pad * 2)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(" ")

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} fill="none" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`sg-${color.replace("#", "")}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={`0,${H} ${pts} ${W},${H}`}
        fill={`url(#sg-${color.replace("#", "")})`}
      />
      <polyline
        points={pts}
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// ── Helpers ──────────────────────────────────────────────────────────────────

type TimeAgoT = (key: string, values?: Record<string, string | number>) => string

function timeAgo(date: Date, t: TimeAgoT): string {
  const diff = Date.now() - date.getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return t("justNow")
  if (mins < 60) return t("minutes", { count: mins })
  const hours = Math.floor(mins / 60)
  if (hours < 24) return t("hours", { count: hours })
  const days = Math.floor(hours / 24)
  if (days === 1) return t("yesterday")
  return t("days", { count: days })
}

function bucketByDay(dates: Date[], days = 7): number[] {
  const counts = Array<number>(days).fill(0)
  const now = Date.now()
  for (const d of dates) {
    const daysAgo = Math.floor((now - d.getTime()) / 86_400_000)
    if (daysAgo >= 0 && daysAgo < days) counts[days - 1 - daysAgo]++
  }
  return counts
}

function initials(name: string | null | undefined): string {
  if (!name) return "?"
  return name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default async function DashboardPage() {
  const session = await auth()
  const locale = await getLocale()
  const t = await getTranslations("dashboard")
  const dateLocale = locale === "el" ? el : enUS

  const now = new Date()
  const sevenDaysAgo = startOfDay(subDays(now, 6))
  const thisMonth = startOfMonth(now)
  const lastMonth = startOfMonth(subMonths(now, 1))

  const [
    totalCustomers,
    customersThisMonth,
    customersLastMonth,
    surveyByStatus,
    totalSurveys,
    recentSurveys,
    topCustomers,
    surveysLast7Raw,
    customersLast7Raw,
    proposalByStatus,
    totalProposals,
    recentProposals,
    connections,
    totalUsers,
    totalMedia,
  ] = await Promise.all([
    // Customers
    db.customer.count(),
    db.customer.count({ where: { insdate: { gte: thisMonth } } }),
    db.customer.count({ where: { insdate: { gte: lastMonth, lt: thisMonth } } }),

    // Surveys
    db.siteSurvey.groupBy({ by: ["status"], _count: { id: true } }),
    db.siteSurvey.count(),
    db.siteSurvey.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { name: true, city: true } },
        surveyor: { select: { name: true, email: true } },
      },
    }),

    // Top customers by survey count
    db.customer.findMany({
      take: 5,
      where: { siteSurveys: { some: {} } },
      orderBy: { siteSurveys: { _count: "desc" } },
      select: {
        id: true,
        name: true,
        city: true,
        _count: { select: { siteSurveys: true } },
      },
    }),

    // 7-day trends
    db.siteSurvey.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      select: { createdAt: true },
    }),
    db.customer.findMany({
      where: { insdate: { gte: sevenDaysAgo } },
      select: { insdate: true },
    }),

    // Proposals
    db.surveyProposal.groupBy({ by: ["status"], _count: { id: true } }),
    db.surveyProposal.count(),
    db.surveyProposal.findMany({
      take: 4,
      orderBy: { createdAt: "desc" },
      include: { survey: { select: { name: true, customer: { select: { name: true } } } } },
    }),

    // Connections
    db.connection.count({ where: { isActive: true } }),

    // Misc
    db.user.count(),
    db.mediaFile.count(),
  ])

  // ── Derived values ──────────────────────────────────────────────────────────

  const userName = session?.user?.name ?? session?.user?.email?.split("@")[0] ?? "—"
  const hour = now.getHours()
  const greetingKey = hour < 12 ? "greeting.morning" : hour < 18 ? "greeting.afternoon" : "greeting.evening"

  const surveyMap: Record<string, number> = Object.fromEntries(
    surveyByStatus.map((s: { status: string; _count: { id: number } }) => [s.status, s._count.id])
  )
  const proposalMap: Record<string, number> = Object.fromEntries(
    proposalByStatus.map((p: { status: string; _count: { id: number } }) => [p.status, p._count.id])
  )

  const activeSurveys = (surveyMap["IN_PROGRESS"] ?? 0) + (surveyMap["SCHEDULED"] ?? 0)
  const completedSurveys = surveyMap["COMPLETED"] ?? 0
  const acceptedProposals = proposalMap["ACCEPTED"] ?? 0
  const acceptanceRate = totalProposals > 0 ? Math.round((acceptedProposals / totalProposals) * 100) : 0

  const customerDelta =
    customersLastMonth > 0
      ? Number(((customersThisMonth - customersLastMonth) / customersLastMonth) * 100).toFixed(0)
      : null

  const surveysLast7 = bucketByDay(surveysLast7Raw.map((s: { createdAt: Date }) => s.createdAt))
  const customersLast7 = bucketByDay(
    customersLast7Raw
      .map((c: { insdate: Date | null }) => c.insdate)
      .filter((d: Date | null): d is Date => d !== null)
  )

  const maxTopSurveys = topCustomers[0]?._count.siteSurveys ?? 1

  const timeAgoT: TimeAgoT = (key, values) =>
    t(`timeAgo.${key}` as never, values as never)

  const surveyStatusLabel = (status: string) =>
    t(`surveyStatus.${status.toLowerCase()}` as never)
  const proposalStatusLabel = (status: string) =>
    t(`proposalStatus.${status.toLowerCase()}` as never)

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5 pb-10 max-w-[1440px]">

      {/* ── Accent line ───────────────────────────────────────────────────── */}
      <div className="h-[3px] rounded-full -mx-2" style={{
        background: "linear-gradient(90deg, #6366f1 0%, #8b5cf6 25%, #0ea5e9 50%, #16a34a 75%, #f59e0b 100%)",
        opacity: 0.6,
      }} />

      {/* ── Hero header ───────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest"
            style={{ color: "var(--foreground-subtle)" }}>
            {format(now, "EEEE · d MMMM yyyy", { locale: dateLocale })}
          </p>
          <h1 className="text-[24px] font-bold tracking-tight mt-0.5" style={{ color: "var(--foreground)" }}>
            {t(greetingKey as never)},{" "}
            <span style={{ color: "var(--primary)" }}>{userName}</span>
          </h1>
          <p className="text-[12px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
            {t("subtitle", { surveys: totalSurveys, customers: totalCustomers, users: totalUsers })}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 pt-1">
          <Link href="/customers" className="btn btn-secondary btn-sm">
            <Building2 className="size-3.5" /> {t("cta.customers")}
          </Link>
          <Link href="/site-survey" className="btn btn-primary btn-sm">
            <Plus className="size-3.5" /> {t("cta.newSurvey")}
          </Link>
        </div>
      </div>

      {/* ── Survey-first KPI Cards (3, Surveys highlighted) ───────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">

        {/* Surveys — primary card, spans wider on md+ */}
        <Link href="/site-survey"
          className="group rounded-2xl p-5 flex flex-col justify-between overflow-hidden relative hover:shadow-lg transition-all duration-200 hover:-translate-y-[1px] md:col-span-1"
          style={{
            background: "linear-gradient(135deg, var(--card) 0%, rgba(234,88,12,0.04) 100%)",
            border: "1px solid var(--border)",
            minHeight: 160,
          }}>
          <div className="absolute inset-x-0 top-0 h-[3px]" style={{ background: "#ea580c" }} />
          <div className="flex items-start justify-between">
            <div className="size-10 rounded-xl flex items-center justify-center" style={{ background: "#fff7ed" }}>
              <ClipboardList className="size-5" style={{ color: "#ea580c" }} />
            </div>
            {activeSurveys > 0 && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{ background: "#fff7ed", color: "#c2410c" }}>
                {t("kpi.activeBadge", { count: activeSurveys })}
              </span>
            )}
          </div>
          <div>
            <p className="text-[38px] font-bold tabular-nums leading-none mt-2"
              style={{ color: "var(--foreground)" }}>
              {totalSurveys.toLocaleString()}
            </p>
            <div className="flex items-center justify-between mt-2">
              <div>
                <p className="text-[13px] font-semibold" style={{ color: "var(--foreground-muted)" }}>
                  {t("kpi.surveys")}
                </p>
                <p className="text-[11px]" style={{ color: "var(--foreground-subtle)" }}>
                  {t("kpi.surveysSubtitle", { count: completedSurveys })}
                </p>
              </div>
              <div className="opacity-70 group-hover:opacity-100 transition-opacity">
                <Sparkline values={surveysLast7} color="#ea580c" />
              </div>
            </div>
          </div>
        </Link>

        {/* Customers */}
        <Link href="/customers"
          className="group rounded-2xl p-5 flex flex-col justify-between overflow-hidden relative hover:shadow-lg transition-all duration-200 hover:-translate-y-[1px]"
          style={{ background: "var(--card)", border: "1px solid var(--border)", minHeight: 160 }}>
          <div className="absolute inset-x-0 top-0 h-[2px]" style={{ background: "#4f46e5" }} />
          <div className="flex items-start justify-between">
            <div className="size-9 rounded-xl flex items-center justify-center" style={{ background: "#eef2ff" }}>
              <Building2 className="size-[18px]" style={{ color: "#4f46e5" }} />
            </div>
            {customerDelta !== null && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{
                  background: Number(customerDelta) >= 0 ? "#f0fdf4" : "#fef2f2",
                  color: Number(customerDelta) >= 0 ? "#15803d" : "#b91c1c",
                }}>
                {Number(customerDelta) >= 0 ? "▲" : "▼"} {t("kpi.deltaBadge", { delta: Math.abs(Number(customerDelta)) })}
              </span>
            )}
          </div>
          <div>
            <p className="text-[34px] font-bold tabular-nums leading-none mt-2"
              style={{ color: "var(--foreground)" }}>
              {totalCustomers.toLocaleString()}
            </p>
            <div className="flex items-center justify-between mt-1.5">
              <div>
                <p className="text-[12px] font-medium" style={{ color: "var(--foreground-muted)" }}>
                  {t("kpi.customers")}
                </p>
                {customersThisMonth > 0 && (
                  <p className="text-[11px]" style={{ color: "var(--foreground-subtle)" }}>
                    {t("kpi.customersSubtitle", { count: customersThisMonth })}
                  </p>
                )}
              </div>
              <div className="opacity-60 group-hover:opacity-100 transition-opacity">
                <Sparkline values={customersLast7} color="#4f46e5" />
              </div>
            </div>
          </div>
        </Link>

        {/* Proposals */}
        <Link href="/site-survey"
          className="group rounded-2xl p-5 flex flex-col justify-between overflow-hidden relative hover:shadow-lg transition-all duration-200 hover:-translate-y-[1px]"
          style={{ background: "var(--card)", border: "1px solid var(--border)", minHeight: 160 }}>
          <div className="absolute inset-x-0 top-0 h-[2px]" style={{ background: "#16a34a" }} />
          <div className="flex items-start justify-between">
            <div className="size-9 rounded-xl flex items-center justify-center" style={{ background: "#f0fdf4" }}>
              <FileText className="size-[18px]" style={{ color: "#16a34a" }} />
            </div>
            {totalProposals > 0 && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{ background: "#f0fdf4", color: "#15803d" }}>
                {t("kpi.winRate", { rate: acceptanceRate })}
              </span>
            )}
          </div>
          <div>
            <p className="text-[34px] font-bold tabular-nums leading-none mt-2"
              style={{ color: "var(--foreground)" }}>
              {totalProposals.toLocaleString()}
            </p>
            <div className="mt-1.5">
              <p className="text-[12px] font-medium" style={{ color: "var(--foreground-muted)" }}>
                {t("kpi.proposals")}
              </p>
              <p className="text-[11px]" style={{ color: "var(--foreground-subtle)" }}>
                {t("kpi.proposalsSubtitle", { accepted: acceptedProposals, sent: proposalMap["SENT"] ?? 0 })}
              </p>
            </div>
          </div>
        </Link>

      </div>

      {/* ── Survey Pipeline (full-width hero panel) ───────────────────────── */}
      <div className="rounded-2xl p-5"
        style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-[13px] font-semibold" style={{ color: "var(--foreground)" }}>
              {t("pipeline.title")}
            </h2>
            <p className="text-[11px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
              {t("pipeline.subtitle", { total: totalSurveys })}
            </p>
          </div>
          <Link href="/site-survey"
            className="text-[11px] font-semibold flex items-center gap-1 hover:underline"
            style={{ color: "var(--primary)" }}>
            {t("pipeline.viewAll")} <ArrowRight className="size-3" />
          </Link>
        </div>

        {totalSurveys > 0 ? (
          <>
            {/* Segmented bar */}
            <div className="flex h-3 rounded-full overflow-hidden gap-[2px] mb-6">
              {(["COMPLETED", "IN_PROGRESS", "SCHEDULED", "DRAFT", "CANCELLED"] as const).map((status) => {
                const count = surveyMap[status] ?? 0
                if (!count) return null
                const pct = (count / totalSurveys) * 100
                return (
                  <div key={status} title={`${surveyStatusLabel(status)}: ${count}`}
                    style={{ width: `${pct}%`, background: SURVEY_STATUS[status].color, borderRadius: 4, minWidth: 5 }} />
                )
              })}
            </div>

            {/* Per-status stats */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(Object.entries(SURVEY_STATUS) as [keyof typeof SURVEY_STATUS, { key: string; color: string }][]).map(([status, cfg]) => {
                const count = surveyMap[status] ?? 0
                const pct = totalSurveys > 0 ? Math.round((count / totalSurveys) * 100) : 0
                return (
                  <div key={status}
                    className="rounded-xl p-3 flex flex-col gap-1 transition-colors"
                    style={{ background: cfg.color + "10", border: `1px solid ${cfg.color}25` }}>
                    <div className="size-1.5 rounded-full" style={{ background: cfg.color }} />
                    <p className="text-[22px] font-bold tabular-nums leading-none mt-1"
                      style={{ color: "var(--foreground)" }}>
                      {count}
                    </p>
                    <p className="text-[10px] font-semibold leading-tight" style={{ color: cfg.color }}>
                      {surveyStatusLabel(status)}
                    </p>
                    <p className="text-[10px]" style={{ color: "var(--foreground-subtle)" }}>
                      {pct}%
                    </p>
                  </div>
                )
              })}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <div className="size-12 rounded-2xl flex items-center justify-center" style={{ background: "#fff7ed" }}>
              <ClipboardList className="size-5" style={{ color: "#ea580c" }} />
            </div>
            <p className="text-[13px] font-medium" style={{ color: "var(--foreground-muted)" }}>
              {t("pipeline.empty")}
            </p>
            <Link href="/site-survey" className="btn btn-primary btn-sm">
              <Plus className="size-3.5" /> {t("pipeline.createFirst")}
            </Link>
          </div>
        )}
      </div>

      {/* ── Three-column: Recent Surveys | Top Customers | Recent Proposals ─ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Recent Surveys */}
        <div className="rounded-2xl overflow-hidden"
          style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
          <div className="px-5 py-4 flex items-center justify-between"
            style={{ borderBottom: "1px solid var(--border)" }}>
            <div>
              <h2 className="text-[13px] font-semibold" style={{ color: "var(--foreground)" }}>
                {t("recentSurveys.title")}
              </h2>
              <p className="text-[11px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                {t("recentSurveys.subtitle")}
              </p>
            </div>
            <Link href="/site-survey"
              className="text-[11px] font-semibold flex items-center gap-1 hover:underline"
              style={{ color: "var(--primary)" }}>
              {t("recentSurveys.viewAll")} <ArrowRight className="size-3" />
            </Link>
          </div>

          {recentSurveys.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2">
              <ClipboardList className="size-6" style={{ color: "var(--foreground-subtle)" }} />
              <p className="text-[12px]" style={{ color: "var(--foreground-muted)" }}>
                {t("recentSurveys.empty")}
              </p>
            </div>
          ) : recentSurveys.map((s: any, i: number) => {
            const sc = SURVEY_STATUS[s.status as keyof typeof SURVEY_STATUS]
            const isLast = i === recentSurveys.length - 1
            return (
              <Link key={s.id} href="/site-survey"
                className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--muted)]/40 transition-colors group"
                style={{ borderBottom: isLast ? "none" : "1px solid var(--border)" }}>
                <div className="size-8 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: (sc?.color ?? "#94a3b8") + "18" }}>
                  <ClipboardList className="size-3.5" style={{ color: sc?.color ?? "#94a3b8" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-semibold truncate" style={{ color: "var(--foreground)" }}>
                    {s.name}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: "var(--foreground-muted)" }}>
                    {s.customer.name}
                    {s.customer.city ? ` · ${s.customer.city}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                    style={{ background: (sc?.color ?? "#94a3b8") + "18", color: sc?.color ?? "#94a3b8" }}>
                    {sc ? surveyStatusLabel(s.status) : s.status}
                  </span>
                  <ChevronRight className="size-3 opacity-0 group-hover:opacity-50 transition-opacity"
                    style={{ color: "var(--foreground-muted)" }} />
                </div>
              </Link>
            )
          })}
        </div>

        {/* Top Customers */}
        <div className="rounded-2xl overflow-hidden"
          style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
          <div className="px-5 py-4 flex items-center justify-between"
            style={{ borderBottom: "1px solid var(--border)" }}>
            <div>
              <h2 className="text-[13px] font-semibold" style={{ color: "var(--foreground)" }}>
                {t("topCustomers.title")}
              </h2>
              <p className="text-[11px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                {t("topCustomers.subtitle")}
              </p>
            </div>
            <Trophy className="size-4" style={{ color: "#f59e0b" }} />
          </div>

          {topCustomers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2">
              <Building2 className="size-6" style={{ color: "var(--foreground-subtle)" }} />
              <p className="text-[12px]" style={{ color: "var(--foreground-muted)" }}>
                {t("topCustomers.empty")}
              </p>
            </div>
          ) : topCustomers.map((c: any, i: number) => {
            const pct = Math.round((c._count.siteSurveys / maxTopSurveys) * 100)
            const medalColors = ["#f59e0b", "#94a3b8", "#b45309", "#64748b", "#64748b"]
            return (
              <Link key={c.id} href="/customers"
                className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--muted)]/40 transition-colors group"
                style={{ borderBottom: i < topCustomers.length - 1 ? "1px solid var(--border)" : "none" }}>
                <div className="size-6 rounded-lg flex items-center justify-center shrink-0 text-[11px] font-bold"
                  style={{ background: medalColors[i] + "20", color: medalColors[i] }}>
                  {i + 1}
                </div>
                <div className="size-7 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold"
                  style={{ background: "#eef2ff", color: "#4f46e5" }}>
                  {initials(c.name)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-semibold truncate" style={{ color: "var(--foreground)" }}>
                    {c.name ?? "—"}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "var(--muted)" }}>
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "#4f46e5" }} />
                    </div>
                  </div>
                </div>
                <span className="text-[12px] font-bold tabular-nums shrink-0"
                  style={{ color: "var(--foreground)" }}>
                  {c._count.siteSurveys}
                </span>
              </Link>
            )
          })}
        </div>

        {/* Recent Proposals */}
        <div className="rounded-2xl overflow-hidden"
          style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
          <div className="px-5 py-4 flex items-center justify-between"
            style={{ borderBottom: "1px solid var(--border)" }}>
            <div>
              <h2 className="text-[13px] font-semibold" style={{ color: "var(--foreground)" }}>
                {t("recentProposals.title")}
              </h2>
              <p className="text-[11px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                {t("recentProposals.subtitle")}
              </p>
            </div>
            <Link href="/site-survey"
              className="text-[11px] font-semibold flex items-center gap-1 hover:underline"
              style={{ color: "var(--primary)" }}>
              {t("recentProposals.viewAll")} <ArrowRight className="size-3" />
            </Link>
          </div>

          {recentProposals.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2">
              <FileText className="size-6" style={{ color: "var(--foreground-subtle)" }} />
              <p className="text-[12px]" style={{ color: "var(--foreground-muted)" }}>
                {t("recentProposals.empty")}
              </p>
            </div>
          ) : recentProposals.map((p: any, i: number) => {
            const pc = PROPOSAL_STATUS[p.status as keyof typeof PROPOSAL_STATUS]
            const isLast = i === recentProposals.length - 1
            return (
              <Link key={p.id} href="/site-survey"
                className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--muted)]/40 transition-colors group"
                style={{ borderBottom: isLast ? "none" : "1px solid var(--border)" }}>
                <div className="size-8 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: (pc?.color ?? "#94a3b8") + "18" }}>
                  <FileText className="size-3.5" style={{ color: pc?.color ?? "#94a3b8" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-semibold truncate" style={{ color: "var(--foreground)" }}>
                    {p.title}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: "var(--foreground-muted)" }}>
                    {p.survey.customer.name}
                  </p>
                </div>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0"
                  style={{ background: (pc?.color ?? "#94a3b8") + "18", color: pc?.color ?? "#94a3b8" }}>
                  {pc ? proposalStatusLabel(p.status) : p.status}
                </span>
              </Link>
            )
          })}
        </div>
      </div>

      {/* ── Survey-relevant Quick Access bar ──────────────────────────────── */}
      <div className="rounded-2xl p-5" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
        <h2 className="text-[13px] font-semibold mb-3" style={{ color: "var(--foreground)" }}>
          {t("quickAccess.title")}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {([
            { label: t("quickAccess.newSurvey"),        href: "/site-survey",                      Icon: ClipboardList,   color: "#ea580c" },
            { label: t("quickAccess.customers"),        href: "/customers",                        Icon: Building2,       color: "#4f46e5" },
            { label: t("quickAccess.vatLookup"),        href: "/vat-lookup",                       Icon: Search,          color: "#0ea5e9" },
            { label: t("quickAccess.media"),            href: "/media",                            Icon: Image,           color: "#7c3aed" },
            { label: t("quickAccess.surveyQuestions"),  href: "/master-options/survey-questions",  Icon: BarChart3,       color: "#16a34a" },
          ] as const).map((item) => (
            <Link key={item.label} href={item.href}
              className="flex items-center gap-2.5 py-2.5 px-3 rounded-xl hover:bg-[var(--muted)]/50 transition-colors group"
              style={{ border: "1px solid var(--border)" }}>
              <div className="size-7 rounded-lg flex items-center justify-center shrink-0"
                style={{ background: item.color + "18" }}>
                <item.Icon className="size-3.5" style={{ color: item.color }} />
              </div>
              <span className="text-[12px] font-medium flex-1 truncate" style={{ color: "var(--foreground)" }}>
                {item.label}
              </span>
            </Link>
          ))}
        </div>
      </div>

      {/* ── Activity Timeline ─────────────────────────────────────────────── */}
      {(() => {
        type ActivityItem = {
          id: string
          label: string
          sub: string
          time: Date
          iconColor: string
          iconBg: string
          type: "survey" | "proposal"
        }

        const items: ActivityItem[] = [
          ...recentSurveys.map((s: any) => ({
            id: `s-${s.id}`,
            label: s.name,
            sub: t("timeline.surveyType", { customer: s.customer.name }),
            time: new Date(s.createdAt),
            iconColor: SURVEY_STATUS[s.status as keyof typeof SURVEY_STATUS]?.color ?? "#94a3b8",
            iconBg: (SURVEY_STATUS[s.status as keyof typeof SURVEY_STATUS]?.color ?? "#94a3b8") + "18",
            type: "survey" as const,
          })),
          ...recentProposals.map((p: any) => ({
            id: `p-${p.id}`,
            label: p.title,
            sub: t("timeline.proposalType", { customer: p.survey.customer.name }),
            time: new Date(p.createdAt),
            iconColor: PROPOSAL_STATUS[p.status as keyof typeof PROPOSAL_STATUS]?.color ?? "#94a3b8",
            iconBg: (PROPOSAL_STATUS[p.status as keyof typeof PROPOSAL_STATUS]?.color ?? "#94a3b8") + "18",
            type: "proposal" as const,
          })),
        ]
          .sort((a, b) => b.time.getTime() - a.time.getTime())
          .slice(0, 8)

        if (items.length === 0) return null

        return (
          <div className="rounded-2xl overflow-hidden" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
            <div className="px-5 py-4 flex items-center justify-between"
              style={{ borderBottom: "1px solid var(--border)" }}>
              <div>
                <h2 className="text-[13px] font-semibold" style={{ color: "var(--foreground)" }}>
                  {t("timeline.title")}
                </h2>
                <p className="text-[11px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                  {t("timeline.subtitle")}
                </p>
              </div>
              <Zap className="size-4" style={{ color: "#f59e0b" }} />
            </div>

            <div className="px-5 py-4">
              <div className="relative">
                <div className="absolute left-3.5 top-0 bottom-0 w-[1px]"
                  style={{ background: "var(--border)" }} />

                <div className="space-y-4">
                  {items.map((item) => (
                    <div key={item.id} className="flex items-start gap-4 relative">
                      <div className="size-7 rounded-full flex items-center justify-center shrink-0 z-10 relative"
                        style={{ background: item.iconBg, border: `1.5px solid ${item.iconColor}40` }}>
                        {item.type === "survey" && <ClipboardList className="size-3" style={{ color: item.iconColor }} />}
                        {item.type === "proposal" && <FileText className="size-3" style={{ color: item.iconColor }} />}
                      </div>

                      <div className="flex-1 min-w-0 pt-0.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[12px] font-semibold truncate" style={{ color: "var(--foreground)" }}>
                              {item.label}
                            </p>
                            <p className="text-[11px] truncate" style={{ color: "var(--foreground-muted)" }}>
                              {item.sub}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 mt-0.5">
                            <Clock className="size-3" style={{ color: "var(--foreground-subtle)" }} />
                            <span className="text-[10px] tabular-nums" style={{ color: "var(--foreground-subtle)" }}>
                              {timeAgo(item.time, timeAgoT)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )
      })()}

      {/* ── Stats Footer Strip (slim, 3 items) ────────────────────────────── */}
      <div className="grid grid-cols-3 gap-3">
        {([
          { label: t("statsFooter.teamMembers"),  value: totalUsers,               Icon: Users,  color: "#7c3aed", href: "/users" },
          { label: t("statsFooter.mediaFiles"),   value: totalMedia,               Icon: Image,  color: "#0ea5e9", href: "/media" },
          { label: t("statsFooter.activePipes"),  value: connections,              Icon: MapPin, color: "#16a34a", href: "/connections" },
        ] as const).map(({ label, value, Icon, color, href }) => (
          <Link key={label} href={href}
            className="flex items-center gap-3 rounded-xl px-4 py-3 hover:shadow-sm transition-all"
            style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
            <div className="size-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ background: color + "15" }}>
              <Icon className="size-3.5" style={{ color }} />
            </div>
            <div className="min-w-0">
              <p className="text-[18px] font-bold tabular-nums leading-none" style={{ color: "var(--foreground)" }}>
                {value.toLocaleString()}
              </p>
              <p className="text-[11px] mt-0.5 truncate" style={{ color: "var(--foreground-muted)" }}>
                {label}
              </p>
            </div>
          </Link>
        ))}
      </div>

    </div>
  )
}
