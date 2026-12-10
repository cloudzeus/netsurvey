// Scored compliance version history: a dual-line SVG progression chart (NIS2 + ISO)
// plus a per-version timeline. Server component — no client JS, no chart dependency.
import { Badge } from "@/components/ui/badge"

export type ComplianceVersionRow = {
  id: number
  version: number
  nis2Score: number
  isoScore: number
  nis2Band: string
  isoBand: string
  gaps: unknown
  createdAt: string | Date
  requirement?: { id: number; title: string; section: string } | null
}

const NIS2_C = "#2b3a86" // navy
const ISO_C = "#7c3aed"  // violet

function scoreColor(pct: number): string {
  if (pct >= 90) return "#16a34a"
  if (pct >= 70) return "#0ea5e9"
  if (pct >= 40) return "#f59e0b"
  return "#dc2626"
}

function Chart({ versions }: { versions: ComplianceVersionRow[] }) {
  const W = 480, H = 180, padL = 30, padR = 12, padT = 12, padB = 22
  const plotW = W - padL - padR, plotH = H - padT - padB
  const n = versions.length
  const x = (i: number) => padL + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW)
  const y = (s: number) => padT + (1 - Math.max(0, Math.min(100, s)) / 100) * plotH
  const line = (key: "nis2Score" | "isoScore") =>
    versions.map((v, i) => `${x(i)},${y(v[key])}`).join(" ")

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img"
      aria-label="Πρόοδος βαθμολογίας συμμόρφωσης ανά version">
      {/* band gridlines */}
      {[0, 40, 70, 90, 100].map((g) => (
        <g key={g}>
          <line x1={padL} y1={y(g)} x2={W - padR} y2={y(g)}
            stroke="var(--border)" strokeWidth={1} strokeDasharray={g === 0 || g === 100 ? "0" : "3 3"} />
          <text x={padL - 5} y={y(g) + 3} textAnchor="end"
            fontSize="9" fill="var(--foreground-subtle)">{g}</text>
        </g>
      ))}
      {/* x labels */}
      {versions.map((v, i) => (
        <text key={v.id} x={x(i)} y={H - 6} textAnchor="middle"
          fontSize="9" fill="var(--foreground-subtle)">v{v.version}</text>
      ))}
      {/* lines */}
      {n >= 2 && <polyline points={line("nis2Score")} fill="none" stroke={NIS2_C} strokeWidth={2} />}
      {n >= 2 && <polyline points={line("isoScore")} fill="none" stroke={ISO_C} strokeWidth={2} />}
      {/* dots */}
      {versions.map((v, i) => (
        <g key={`d${v.id}`}>
          <circle cx={x(i)} cy={y(v.nis2Score)} r={3} fill={NIS2_C} />
          <circle cx={x(i)} cy={y(v.isoScore)} r={3} fill={ISO_C} />
        </g>
      ))}
    </svg>
  )
}

export function ComplianceHistory({ versions }: { versions: ComplianceVersionRow[] }) {
  if (!versions.length) return null
  const fmt = (d: string | Date) => new Date(d).toLocaleDateString("el-GR")
  const latest = versions[versions.length - 1]

  return (
    <div className="mt-3 rounded-lg border bg-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold">Ιστορικό συμμόρφωσης</span>
        <span className="flex items-center gap-3 text-[length:var(--fs-11)]">
          <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full" style={{ background: NIS2_C }} />NIS2</span>
          <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full" style={{ background: ISO_C }} />ISO 27001</span>
          <span className="text-muted-foreground">· {versions.length} {versions.length === 1 ? "version" : "versions"}</span>
        </span>
      </div>

      {versions.length >= 2 ? (
        <Chart versions={versions} />
      ) : (
        <p className="text-xs text-muted-foreground">
          Μία version — ολοκληρώστε κι άλλο requirement συμμόρφωσης για να δείτε πρόοδο. Τρέχον: NIS2 {latest.nis2Score}% · ISO {latest.isoScore}%.
        </p>
      )}

      {/* timeline */}
      <ol className="mt-3 space-y-1.5">
        {[...versions].reverse().map((v) => {
          const gaps = Array.isArray(v.gaps) ? (v.gaps as string[]) : []
          return (
            <li key={v.id} className="flex flex-wrap items-center gap-2 border-t pt-1.5 first:border-t-0 first:pt-0">
              <span className="rounded-sm bg-muted px-1.5 py-0.5 text-[length:var(--fs-11)] font-semibold tabular-nums">v{v.version}</span>
              <span className="text-xs text-muted-foreground tabular-nums">{fmt(v.createdAt)}</span>
              {v.requirement && (
                <span className="min-w-0 flex-1 truncate text-xs" title={v.requirement.title}>
                  ✓ {v.requirement.title}
                </span>
              )}
              <span className="ml-auto flex items-center gap-1.5">
                <span className="rounded-sm px-1.5 py-0.5 text-[length:var(--fs-11)] font-semibold tabular-nums"
                  style={{ background: "var(--muted)", color: scoreColor(v.nis2Score) }}>NIS2 {v.nis2Score}%</span>
                <span className="rounded-sm px-1.5 py-0.5 text-[length:var(--fs-11)] font-semibold tabular-nums"
                  style={{ background: "var(--muted)", color: scoreColor(v.isoScore) }}>ISO {v.isoScore}%</span>
                {gaps.length > 0 && <Badge variant="warning">{gaps.length} κενά</Badge>}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
