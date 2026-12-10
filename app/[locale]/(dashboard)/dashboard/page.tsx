import { db } from "@/lib/db"
import { auth } from "@/lib/auth"
import { format, subDays, startOfDay, startOfMonth, subMonths } from "date-fns"
import { el, enUS } from "date-fns/locale"
import Link from "next/link"
import { getTranslations, getLocale } from "next-intl/server"
import {
  Building2, ClipboardList, FileText, ArrowRight,
  ChevronRight, Plus, Users, Image,
  Trophy, MapPin, Clock,
  Search, BarChart3,
} from "lucide-react"
import { PageHeader, KpiTile } from "@/components/admin/page"

export const metadata = { title: "Dashboard" }
export const dynamic = "force-dynamic"

// ── Status palette (functional colour only, aligned to design tokens) ─────────

const SURVEY_STATUS = {
  DRAFT:       { color: "var(--foreground-subtle)" },
  SCHEDULED:   { color: "var(--primary)" },
  IN_PROGRESS: { color: "var(--warning)" },
  COMPLETED:   { color: "var(--success)" },
  CANCELLED:   { color: "var(--danger)" },
} as const

const PROPOSAL_STATUS = {
  DRAFT:    { color: "var(--foreground-subtle)" },
  SENT:     { color: "var(--primary)" },
  ACCEPTED: { color: "var(--success)" },
  REJECTED: { color: "var(--danger)" },
} as const

// ── Primitives (shadcn-admin visual language) ────────────────────────────────

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-xl border bg-[var(--card)] shadow-[var(--shadow-xs)] ${className}`}
      style={{ borderColor: "var(--border)" }}
    >
      {children}
    </div>
  )
}

function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-4" style={{ borderBottom: "1px solid var(--border)" }}>
      <div className="min-w-0">
        <h2 className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs" style={{ color: "var(--foreground-muted)" }}>{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

function ViewAll({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="flex items-center gap-1 text-xs font-medium hover:underline shrink-0" style={{ color: "var(--primary)" }}>
      {label} <ArrowRight className="size-3" />
    </Link>
  )
}

// ── Mini area chart (neutral, single accent) ──────────────────────────────────

function AreaChart({ values }: { values: number[] }) {
  if (values.length < 2) return null
  const max = Math.max(...values, 1)
  const W = 100, H = 36, pad = 2
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * W
    const y = H - pad - (v / max) * (H - pad * 2)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(" ")
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-16 w-full" fill="none">
      <defs>
        <linearGradient id="area-primary" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.18" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${H} ${pts} ${W},${H}`} fill="url(#area-primary)" />
      <polyline points={pts} stroke="var(--primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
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
    db.customer.count(),
    db.customer.count({ where: { insdate: { gte: thisMonth } } }),
    db.customer.count({ where: { insdate: { gte: lastMonth, lt: thisMonth } } }),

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

    db.siteSurvey.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      select: { createdAt: true },
    }),
    db.customer.findMany({
      where: { insdate: { gte: sevenDaysAgo } },
      select: { insdate: true },
    }),

    db.surveyProposal.groupBy({ by: ["status"], _count: { id: true } }),
    db.surveyProposal.count(),
    db.surveyProposal.findMany({
      take: 4,
      orderBy: { createdAt: "desc" },
      include: { survey: { select: { name: true, customer: { select: { name: true } } } } },
    }),

    db.connection.count({ where: { isActive: true } }),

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
      ? Math.round(((customersThisMonth - customersLastMonth) / customersLastMonth) * 100)
      : null

  const surveysLast7 = bucketByDay(surveysLast7Raw.map((s: { createdAt: Date }) => s.createdAt))
  const customersLast7 = bucketByDay(
    customersLast7Raw
      .map((c: { insdate: Date | null }) => c.insdate)
      .filter((d: Date | null): d is Date => d !== null)
  )
  const surveys7Total = surveysLast7.reduce((a, b) => a + b, 0)
  const customers7Total = customersLast7.reduce((a, b) => a + b, 0)

  const maxTopSurveys = topCustomers[0]?._count.siteSurveys ?? 1

  const timeAgoT: TimeAgoT = (key, values) => t(`timeAgo.${key}` as never, values as never)
  const surveyStatusLabel = (status: string) => t(`surveyStatus.${status.toLowerCase()}` as never)
  const proposalStatusLabel = (status: string) => t(`proposalStatus.${status.toLowerCase()}` as never)

  // ── KPI definitions ───────────────────────────────────────────────────────

  const kpis = [
    {
      label: t("kpi.surveys"),
      value: totalSurveys,
      hint: activeSurveys > 0 ? t("kpi.activeBadge", { count: activeSurveys }) : t("kpi.surveysSubtitle", { count: completedSurveys }),
      icon: ClipboardList,
      tone: "blue" as const,
      change: null,
      href: "/site-survey",
    },
    {
      label: t("kpi.customers"),
      value: totalCustomers,
      hint: customersThisMonth > 0 ? t("kpi.customersSubtitle", { count: customersThisMonth }) : undefined,
      icon: Building2,
      tone: "green" as const,
      change: customerDelta,
      href: "/customers",
    },
    {
      label: t("kpi.proposals"),
      value: totalProposals,
      hint: totalProposals > 0 ? t("kpi.winRate", { rate: acceptanceRate }) : t("kpi.proposalsSubtitle", { accepted: acceptedProposals, sent: proposalMap["SENT"] ?? 0 }),
      icon: FileText,
      tone: "amber" as const,
      change: null,
      href: "/site-survey",
    },
    {
      label: t("statsFooter.teamMembers"),
      value: totalUsers,
      hint: `${t("statsFooter.mediaFiles")} · ${totalMedia.toLocaleString()}`,
      icon: Users,
      tone: "violet" as const,
      change: null,
      href: "/users",
    },
  ]

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6 pb-10 max-w-[1440px]">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <PageHeader
        title={`${t(greetingKey as never)}, ${userName}`}
        description={`${format(now, "EEEE · d MMMM yyyy", { locale: dateLocale })} — ${t("subtitle", { surveys: totalSurveys, customers: totalCustomers, users: totalUsers })}`}
        actions={
          <>
            <Link href="/customers" className="btn btn-secondary btn-sm">
              <Building2 className="size-3.5" /> {t("cta.customers")}
            </Link>
            <Link href="/site-survey" className="btn btn-primary btn-sm">
              <Plus className="size-3.5" /> {t("cta.newSurvey")}
            </Link>
          </>
        }
      />

      {/* ── KPI cards ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <KpiTile key={k.label} label={k.label} value={k.value.toLocaleString()} hint={k.hint}
            icon={k.icon} tone={k.tone} change={k.change} href={k.href} />
        ))}
      </div>

      {/* ── Chart + pipeline ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">

        {/* 7-day trend chart */}
        <Card className="lg:col-span-2">
          <CardHeader
            title={t("pipeline.title")}
            subtitle={t("pipeline.subtitle", { total: totalSurveys })}
            action={<ViewAll href="/site-survey" label={t("pipeline.viewAll")} />}
          />
          <div className="p-5">
            <div className="flex items-end gap-6">
              <div>
                <p className="text-xs" style={{ color: "var(--foreground-subtle)" }}>{t("kpi.surveys")}</p>
                <p className="text-2xl font-semibold tabular-nums" style={{ color: "var(--foreground)" }}>{surveys7Total}</p>
              </div>
              <div>
                <p className="text-xs" style={{ color: "var(--foreground-subtle)" }}>{t("kpi.customers")}</p>
                <p className="text-2xl font-semibold tabular-nums" style={{ color: "var(--foreground-muted)" }}>{customers7Total}</p>
              </div>
            </div>
            <div className="mt-3">
              <AreaChart values={surveysLast7} />
            </div>

            {totalSurveys > 0 && (
              <>
                <div className="mt-5 flex h-2 gap-[2px] overflow-hidden rounded-full">
                  {(["COMPLETED", "IN_PROGRESS", "SCHEDULED", "DRAFT", "CANCELLED"] as const).map((status) => {
                    const count = surveyMap[status] ?? 0
                    if (!count) return null
                    return (
                      <div key={status} title={`${surveyStatusLabel(status)}: ${count}`}
                        style={{ width: `${(count / totalSurveys) * 100}%`, background: SURVEY_STATUS[status].color, minWidth: 4 }} />
                    )
                  })}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                  {(Object.keys(SURVEY_STATUS) as (keyof typeof SURVEY_STATUS)[]).map((status) => (
                    <div key={status} className="flex items-center gap-1.5">
                      <span className="size-2 rounded-full" style={{ background: SURVEY_STATUS[status].color }} />
                      <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>{surveyStatusLabel(status)}</span>
                      <span className="text-xs font-semibold tabular-nums" style={{ color: "var(--foreground)" }}>{surveyMap[status] ?? 0}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </Card>

        {/* Top customers */}
        <Card>
          <CardHeader title={t("topCustomers.title")} subtitle={t("topCustomers.subtitle")}
            action={<Trophy className="size-4" style={{ color: "var(--foreground-subtle)" }} />} />
          {topCustomers.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10">
              <Building2 className="size-6" style={{ color: "var(--foreground-subtle)" }} />
              <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>{t("topCustomers.empty")}</p>
            </div>
          ) : (
            <div className="p-2">
              {topCustomers.map((c: any, i: number) => {
                const pct = Math.round((c._count.siteSurveys / maxTopSurveys) * 100)
                return (
                  <Link key={c.id} href="/customers" className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-[var(--muted)]">
                    <span className="w-4 text-xs font-semibold tabular-nums" style={{ color: "var(--foreground-subtle)" }}>{i + 1}</span>
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full text-[length:var(--fs-10)] font-semibold"
                      style={{ background: "var(--primary-light)", color: "var(--primary)" }}>{initials(c.name)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium" style={{ color: "var(--foreground)" }}>{c.name ?? "—"}</p>
                      <div className="mt-1 h-1 overflow-hidden rounded-full" style={{ background: "var(--muted)" }}>
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "var(--primary)" }} />
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums" style={{ color: "var(--foreground)" }}>{c._count.siteSurveys}</span>
                  </Link>
                )
              })}
            </div>
          )}
        </Card>
      </div>

      {/* ── Recent surveys + proposals ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">

        {/* Recent surveys */}
        <Card>
          <CardHeader title={t("recentSurveys.title")} subtitle={t("recentSurveys.subtitle")}
            action={<ViewAll href="/site-survey" label={t("recentSurveys.viewAll")} />} />
          {recentSurveys.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10">
              <ClipboardList className="size-6" style={{ color: "var(--foreground-subtle)" }} />
              <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>{t("recentSurveys.empty")}</p>
            </div>
          ) : (
            <div className="p-2">
              {recentSurveys.map((s: any) => {
                const color = SURVEY_STATUS[s.status as keyof typeof SURVEY_STATUS]?.color ?? "var(--foreground-subtle)"
                return (
                  <Link key={s.id} href="/site-survey" className="group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-[var(--muted)]">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: color }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium" style={{ color: "var(--foreground)" }}>{s.name}</p>
                      <p className="truncate text-xs" style={{ color: "var(--foreground-muted)" }}>
                        {s.customer.name}{s.customer.city ? ` · ${s.customer.city}` : ""}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[length:var(--fs-11)] font-semibold uppercase tracking-wide" style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}>
                      <span className="size-1.5 rounded-full" style={{ background: color }} />
                      {surveyStatusLabel(s.status)}
                    </span>
                    <ChevronRight className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-40" style={{ color: "var(--foreground-muted)" }} />
                  </Link>
                )
              })}
            </div>
          )}
        </Card>

        {/* Recent proposals */}
        <Card>
          <CardHeader title={t("recentProposals.title")} subtitle={t("recentProposals.subtitle")}
            action={<ViewAll href="/site-survey" label={t("recentProposals.viewAll")} />} />
          {recentProposals.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10">
              <FileText className="size-6" style={{ color: "var(--foreground-subtle)" }} />
              <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>{t("recentProposals.empty")}</p>
            </div>
          ) : (
            <div className="p-2">
              {recentProposals.map((p: any) => {
                const color = PROPOSAL_STATUS[p.status as keyof typeof PROPOSAL_STATUS]?.color ?? "var(--foreground-subtle)"
                return (
                  <Link key={p.id} href="/site-survey" className="group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-[var(--muted)]">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: color }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium" style={{ color: "var(--foreground)" }}>{p.title}</p>
                      <p className="truncate text-xs" style={{ color: "var(--foreground-muted)" }}>{p.survey.customer.name}</p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[length:var(--fs-11)] font-semibold uppercase tracking-wide" style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}>
                      <span className="size-1.5 rounded-full" style={{ background: color }} />
                      {proposalStatusLabel(p.status)}
                    </span>
                    <div className="flex shrink-0 items-center gap-1 text-xs tabular-nums" style={{ color: "var(--foreground-subtle)" }}>
                      <Clock className="size-3" /> {timeAgo(new Date(p.createdAt), timeAgoT)}
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </Card>
      </div>

      {/* ── Quick access ───────────────────────────────────────────────────── */}
      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold" style={{ color: "var(--foreground)" }}>{t("quickAccess.title")}</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {([
            { label: t("quickAccess.newSurvey"),       href: "/site-survey",                     Icon: ClipboardList },
            { label: t("quickAccess.customers"),       href: "/customers",                       Icon: Building2 },
            { label: t("quickAccess.vatLookup"),       href: "/vat-lookup",                      Icon: Search },
            { label: t("quickAccess.media"),           href: "/media",                           Icon: Image },
            { label: t("quickAccess.surveyQuestions"), href: "/master-options/survey-questions", Icon: BarChart3 },
          ] as const).map((item) => (
            <Link key={item.label} href={item.href}
              className="flex items-center gap-2.5 rounded-lg border px-3 py-2.5 transition-colors hover:bg-[var(--muted)]"
              style={{ borderColor: "var(--border)" }}>
              <item.Icon className="size-4 shrink-0" style={{ color: "var(--foreground-muted)" }} />
              <span className="truncate text-sm font-medium" style={{ color: "var(--foreground)" }}>{item.label}</span>
            </Link>
          ))}
        </div>
      </Card>

      {/* ── Stats footer ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-4">
        {([
          { label: t("statsFooter.teamMembers"), value: totalUsers,  Icon: Users,  href: "/users" },
          { label: t("statsFooter.mediaFiles"),  value: totalMedia,  Icon: Image,  href: "/media" },
          { label: t("statsFooter.activePipes"), value: connections, Icon: MapPin, href: "/connections" },
        ] as const).map(({ label, value, Icon, href }) => (
          <Link key={label} href={href}>
            <Card className="flex items-center gap-3 px-4 py-3 transition-colors hover:border-[var(--border-strong)]">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--muted)" }}>
                <Icon className="size-4" style={{ color: "var(--foreground-muted)" }} />
              </span>
              <div className="min-w-0">
                <p className="text-lg font-semibold leading-none tabular-nums" style={{ color: "var(--foreground)" }}>{value.toLocaleString()}</p>
                <p className="mt-1 truncate text-xs" style={{ color: "var(--foreground-muted)" }}>{label}</p>
              </div>
            </Card>
          </Link>
        ))}
      </div>

    </div>
  )
}
