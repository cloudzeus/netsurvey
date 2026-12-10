"use client"

import React, { useState, useCallback, useTransition } from "react"
import {
  Plus, Pencil, Trash2, Loader2, Sparkles, FileText,
  Cpu, ClipboardList, Globe, ShieldCheck, Bot, Building2, X,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Btn } from "@/components/ui/btn"
import { DataTable, type DataColumn, type RowAction } from "@/components/ui/data-table"
import { ProjectDialog } from "./project-dialog"
import { AiAnalysisDialog } from "./ai-analysis-dialog"
import { SurveyProposalModal } from "./survey-proposal-modal"
import type { SurveyTableRow } from "./site-surveys-table"

// ─── Types ────────────────────────────────────────────────────────────────────

interface RequirementRow {
  id: number
  surveyId: number
  section: string
  source: string
  title: string
  description: string | null
}

interface Props {
  projects: SurveyTableRow[]
  users: { id: string; name: string | null; email: string }[]
  customerOptions: { id: number; name: string | null }[]
}

// ─── Constants ────────────────────────────────────────────────────────────────

const SECTION_ICONS: Record<string, React.ReactNode> = {
  hardware_network: <Cpu className="size-3" strokeWidth={1.5} />,
  software:         <ClipboardList className="size-3" strokeWidth={1.5} />,
  web_ecommerce:    <Globe className="size-3" strokeWidth={1.5} />,
  compliance:       <ShieldCheck className="size-3" strokeWidth={1.5} />,
  iot_ai:           <Bot className="size-3" strokeWidth={1.5} />,
}

const SECTION_BADGE: Record<string, string> = {
  hardware_network: "bg-sky-50 text-sky-700 border-sky-200",
  software:         "bg-violet-50 text-violet-700 border-violet-200",
  web_ecommerce:    "bg-blue-50 text-blue-700 border-blue-200",
  compliance:       "bg-rose-50 text-rose-700 border-rose-200",
  iot_ai:           "bg-teal-50 text-teal-700 border-teal-200",
}

const SECTION_LABELS: Record<string, string> = {
  hardware_network: "Υποδομή & Δίκτυα",
  software:         "Λογισμικό",
  web_ecommerce:    "Web & E-commerce",
  compliance:       "Συμμόρφωση",
  iot_ai:           "IoT & AI",
}

const STATUS_STYLES: Record<string, string> = {
  DRAFT:       "bg-zinc-100 text-zinc-600 border-zinc-200",
  IN_PROGRESS: "bg-blue-50 text-blue-700 border-blue-200",
  COMPLETED:   "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELLED:   "bg-red-50 text-red-700 border-red-200",
}

const STATUS_LABELS: Record<string, string> = {
  DRAFT:       "Πρόχειρο",
  IN_PROGRESS: "Σε εξέλιξη",
  COMPLETED:   "Ολοκληρώθηκε",
  CANCELLED:   "Ακυρώθηκε",
}

const SECTION_ENUM_TO_KEY: Record<string, string> = {
  HARDWARE_NETWORK: "hardware_network",
  SOFTWARE: "software",
  WEB_ECOMMERCE: "web_ecommerce",
  COMPLIANCE: "compliance",
  IOT_AI: "iot_ai",
}

// ─── SectionBadges ────────────────────────────────────────────────────────────

function SectionBadges({ sections }: { sections: string[] }) {
  if (sections.length === 0) {
    return <span style={{ fontSize: 11, color: "var(--muted-foreground)" }}>—</span>
  }
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
      {sections.map((s) => (
        <span
          key={s}
          className={cn(
            "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[length:var(--fs-10)] font-semibold border",
            SECTION_BADGE[s] ?? "bg-zinc-100 text-zinc-600 border-zinc-200"
          )}
        >
          {SECTION_ICONS[s]}
          {SECTION_LABELS[s] ?? s}
        </span>
      ))}
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={cn(
      "inline-flex items-center px-2 py-0.5 rounded-full text-[length:var(--fs-11)] font-semibold border",
      STATUS_STYLES[status] ?? "bg-zinc-100 text-zinc-600 border-zinc-200"
    )}>
      {STATUS_LABELS[status] ?? status}
    </span>
  )
}

// ─── RequirementsPanel ─────────────────────────────────────────────────────────

function RequirementsPanel({ projectId }: { projectId: number }) {
  const [reqs, setReqs]         = useState<RequirementRow[] | null>(null)
  const [loading, setLoading]   = useState(false)
  const [addMode, setAddMode]   = useState<"CUSTOMER" | "COMPANY" | null>(null)
  const [newTitle, setNewTitle] = useState("")
  const [newDesc,  setNewDesc]  = useState("")
  const [newSection, setNewSection] = useState("hardware_network")
  const [saving, setSaving]     = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/site-surveys/${projectId}/requirements`)
      if (res.ok) {
        const data = await res.json()
        setReqs(data.requirements ?? data)
      }
    } finally {
      setLoading(false)
    }
  }, [projectId])

  React.useEffect(() => { load() }, [load])

  const customerReqs = (reqs ?? []).filter((r) => r.source === "CUSTOMER")
  const companyReqs  = (reqs ?? []).filter((r) => r.source === "COMPANY")

  async function addReq(source: "CUSTOMER" | "COMPANY") {
    if (!newTitle.trim()) return
    setSaving(true)
    try {
      const sectionEnum: Record<string, string> = {
        hardware_network: "HARDWARE_NETWORK",
        software: "SOFTWARE",
        web_ecommerce: "WEB_ECOMMERCE",
        compliance: "COMPLIANCE",
        iot_ai: "IOT_AI",
      }
      await fetch(`/api/site-surveys/${projectId}/requirements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: sectionEnum[newSection] ?? "HARDWARE_NETWORK",
          source,
          title: newTitle.trim(),
          description: newDesc.trim() || null,
        }),
      })
      setNewTitle("")
      setNewDesc("")
      setAddMode(null)
      await load()
    } finally {
      setSaving(false)
    }
  }

  async function deleteReq(id: number) {
    await fetch(`/api/site-surveys/${projectId}/requirements/${id}`, { method: "DELETE" })
    await load()
  }

  const inputStyle: React.CSSProperties = {
    background: "var(--background)",
    border: "1px solid var(--border-strong)",
    borderRadius: 6,
    padding: "6px 9px",
    fontSize: 12,
    color: "var(--foreground)",
    outline: "none",
    width: "100%",
  }

  function ReqList({ items, label }: { items: RequirementRow[]; label: string }) {
    return (
      <div style={{ marginBottom: 16 }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>
          {label}
        </p>
        {items.length === 0 ? (
          <p style={{ fontSize: 12, color: "var(--muted-foreground)", fontStyle: "italic" }}>Κανένα στοιχείο</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {items.map((r) => (
              <div
                key={r.id}
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  padding: "8px 10px",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 8,
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 12, fontWeight: 500, color: "var(--foreground)", margin: 0 }}>{r.title}</p>
                  {r.description && (
                    <p style={{ fontSize: 11, color: "var(--muted-foreground)", margin: "2px 0 0" }}>{r.description}</p>
                  )}
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded text-[length:var(--fs-10)] font-semibold border",
                      SECTION_BADGE[SECTION_ENUM_TO_KEY[r.section] ?? "hardware_network"] ?? "bg-zinc-100 text-zinc-600 border-zinc-200"
                    )}
                  >
                    {SECTION_LABELS[SECTION_ENUM_TO_KEY[r.section] ?? "hardware_network"] ?? r.section}
                  </span>
                </div>
                <button
                  onClick={() => deleteReq(r.id)}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted-foreground)", padding: 2, flexShrink: 0 }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = "var(--danger)" }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted-foreground)" }}
                >
                  <X className="size-3.5" strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (loading) {
    return (
      <div style={{ padding: "20px 0", display: "flex", justifyContent: "center" }}>
        <Loader2 className="size-4 animate-spin" style={{ color: "var(--muted-foreground)" }} />
      </div>
    )
  }

  return (
    <div>
      <ReqList items={customerReqs} label="Απαιτήσεις Πελάτη" />
      <ReqList items={companyReqs} label="Προτάσεις Εταιρείας" />

      {/* Add form */}
      {addMode ? (
        <div
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: "10px 12px",
          }}
        >
          <p style={{ fontSize: 12, fontWeight: 500, color: "var(--foreground)", marginBottom: 8 }}>
            {addMode === "CUSTOMER" ? "+ Απαίτηση Πελάτη" : "+ Πρόταση Εταιρείας"}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <select
              value={newSection}
              onChange={(e) => setNewSection(e.target.value)}
              style={{ ...inputStyle }}
            >
              {Object.entries(SECTION_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <input
              autoFocus
              placeholder="Τίτλος…"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              style={inputStyle}
            />
            <textarea
              placeholder="Περιγραφή (προαιρετικό)…"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              rows={2}
              style={{ ...inputStyle, resize: "vertical" }}
            />
            <div style={{ display: "flex", gap: 6 }}>
              <button
                onClick={() => { setAddMode(null); setNewTitle(""); setNewDesc("") }}
                style={{ fontSize: 12, padding: "5px 11px", borderRadius: 6, border: "1px solid var(--border-strong)", background: "transparent", color: "var(--muted-foreground)", cursor: "pointer" }}
              >
                Ακύρωση
              </button>
              <button
                onClick={() => addReq(addMode)}
                disabled={saving || !newTitle.trim()}
                style={{ fontSize: 12, padding: "5px 11px", borderRadius: 6, border: "none", background: "var(--primary)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", gap: 4, opacity: saving ? 0.7 : 1 }}
              >
                {saving && <Loader2 className="size-3 animate-spin" />}
                Αποθήκευση
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
          <button
            onClick={() => setAddMode("CUSTOMER")}
            style={{ fontSize: 12, padding: "6px 11px", borderRadius: 6, border: "1px solid var(--border-strong)", background: "transparent", color: "var(--muted-foreground)", cursor: "pointer", display: "flex", alignItems: "center", gap: 5 }}
          >
            <Plus className="size-3" strokeWidth={2} />
            Απαίτηση Πελάτη
          </button>
          <button
            onClick={() => setAddMode("COMPANY")}
            style={{ fontSize: 12, padding: "6px 11px", borderRadius: 6, border: "1px solid var(--border-strong)", background: "transparent", color: "var(--muted-foreground)", cursor: "pointer", display: "flex", alignItems: "center", gap: 5 }}
          >
            <Plus className="size-3" strokeWidth={2} />
            Πρόταση Εταιρείας
          </button>
        </div>
      )}
    </div>
  )
}

// ─── Expanded project panel ─────────────────────────────────────────────────────

function ExpandedProject({ project, onProposal }: {
  project: SurveyTableRow
  onProposal: (p: SurveyTableRow) => void
}) {
  const [activeTab, setActiveTab] = useState<"requirements" | "proposal">("requirements")
  return (
    <div style={{ padding: "4px 8px 8px" }}>
      {/* Tabs */}
      <div style={{ display: "flex", gap: 0, marginBottom: 16, borderBottom: "1px solid var(--border)" }}>
        {(["requirements", "proposal"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              background: "none",
              border: "none",
              borderBottom: activeTab === tab ? "2px solid var(--primary)" : "2px solid transparent",
              cursor: "pointer",
              padding: "6px 14px",
              fontSize: 12,
              fontWeight: activeTab === tab ? 600 : 400,
              color: activeTab === tab ? "var(--foreground)" : "var(--muted-foreground)",
              marginBottom: -1,
            }}
          >
            {tab === "requirements" ? "Απαιτήσεις & Προτάσεις" : "Πρόταση"}
          </button>
        ))}
      </div>

      {activeTab === "requirements" && <RequirementsPanel projectId={project.id} />}

      {activeTab === "proposal" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <p style={{ fontSize: 12, color: "var(--muted-foreground)", margin: 0 }}>
            Ανοίξτε το παράθυρο πρότασης για να δείτε ή να επεξεργαστείτε την πρόταση.
          </p>
          <button
            onClick={() => onProposal(project)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "7px 14px",
              fontSize: 12,
              fontWeight: 500,
              borderRadius: 8,
              border: "1px solid var(--primary)",
              background: "var(--primary-light)",
              color: "var(--primary)",
              cursor: "pointer",
              alignSelf: "flex-start",
            }}
          >
            <FileText className="size-3.5" strokeWidth={1.5} />
            Άνοιγμα Πρότασης
          </button>
        </div>
      )}
    </div>
  )
}

// ─── ProjectsTable ────────────────────────────────────────────────────────────

export function ProjectsTable({ projects: initialProjects, users, customerOptions }: Props) {
  const [projects, setProjects] = useState<SurveyTableRow[]>(initialProjects)
  const [search, setSearch]     = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingProject, setEditingProject] = useState<SurveyTableRow | null>(null)
  const [aiProject, setAiProject]     = useState<SurveyTableRow | null>(null)
  const [proposalProject, setProposalProject] = useState<SurveyTableRow | null>(null)
  const [, startTransition]  = useTransition()

  const filtered = projects.filter((p) => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      p.name.toLowerCase().includes(q) ||
      (p.customer.name ?? "").toLowerCase().includes(q)
    )
  })

  function handleNew() {
    setEditingProject(null)
    setDialogOpen(true)
  }

  function handleEdit(p: SurveyTableRow) {
    setEditingProject(p)
    setDialogOpen(true)
  }

  function handleDelete(id: number) {
    if (!confirm("Διαγραφή αυτού του έργου;")) return
    startTransition(async () => {
      await fetch(`/api/site-surveys/${id}`, { method: "DELETE" })
      setProjects((prev) => prev.filter((p) => p.id !== id))
    })
  }

  async function handleSaved() {
    const res = await fetch("/api/site-surveys?type=PROJECT&limit=200")
    if (res.ok) {
      const data = await res.json()
      setProjects(
        (data.surveys ?? []).map((s: Record<string, unknown>) => ({
          ...s,
          date: s.date,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
          branchIds: (s.branchIds as number[]) ?? [],
          sections: (s.sections as string[]) ?? [],
          invitations: [],
        }))
      )
    }
  }

  const editingProjectRow = editingProject
    ? {
        id: editingProject.id,
        name: editingProject.name,
        description: editingProject.description,
        customerId: editingProject.customerId,
        sections: editingProject.sections,
        status: editingProject.status,
        type: "PROJECT",
        createdAt: editingProject.createdAt,
        updatedAt: editingProject.updatedAt,
        customer: editingProject.customer,
      }
    : null

  const columns: DataColumn<SurveyTableRow>[] = [
    { key: "name", label: "Έργο", sortable: true, alwaysVisible: true, width: 300,
      sortValue: p => p.name.toLowerCase(), exportValue: p => p.name,
      render: p => (
        <div className="min-w-0">
          <p style={{ fontSize: 13, fontWeight: 500, color: "var(--foreground)", margin: 0 }}>{p.name}</p>
          {p.description && (
            <p style={{ fontSize: 11, color: "var(--muted-foreground)", margin: "2px 0 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 320 }}>
              {p.description}
            </p>
          )}
        </div>
      ) },
    { key: "customer", label: "Πελάτης", sortable: true, width: 190,
      sortValue: p => (p.customer.name ?? "").toLowerCase(),
      exportValue: p => p.customer.name ?? `#${p.customer.id}`,
      render: p => (
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Building2 className="size-3.5 flex-shrink-0" strokeWidth={1.5} style={{ color: "var(--muted-foreground)" }} />
          <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{p.customer.name ?? `#${p.customer.id}`}</span>
        </div>
      ) },
    { key: "sections", label: "Ενότητες", width: 220,
      exportValue: p => p.sections.map(s => SECTION_LABELS[s] ?? s).join(", "),
      render: p => <SectionBadges sections={p.sections} /> },
    { key: "status", label: "Κατάσταση", sortable: true, width: 140,
      sortValue: p => p.status, exportValue: p => STATUS_LABELS[p.status] ?? p.status,
      render: p => <StatusBadge status={p.status} /> },
    { key: "createdAt", label: "Δημιουργήθηκε", sortable: true, width: 140,
      sortValue: p => new Date(p.createdAt).getTime(),
      exportValue: p => new Date(p.createdAt).toLocaleDateString("el-GR"),
      render: p => <span style={{ fontSize: 11, color: "var(--muted-foreground)" }}>{new Date(p.createdAt).toLocaleDateString("el-GR")}</span> },
  ]

  const rowActions = (p: SurveyTableRow): RowAction<SurveyTableRow>[] => [
    { label: "AI Ανάλυση", icon: Sparkles, onSelect: () => setAiProject(p) },
    { label: "Πρόταση", icon: FileText, onSelect: () => setProposalProject(p) },
    { label: "Επεξεργασία", icon: Pencil, onSelect: () => handleEdit(p) },
    { label: "Διαγραφή", icon: Trash2, danger: true, separatorBefore: true, onSelect: () => handleDelete(p.id) },
  ]

  return (
    <div>
      <DataTable<SurveyTableRow>
        tableId="projects"
        columns={columns}
        rows={filtered}
        getRowId={p => String(p.id)}
        exportName="Έργα"
        emptyMessage={search ? "Δεν βρέθηκαν έργα" : "Δεν υπάρχουν έργα ακόμα"}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Αναζήτηση έργων…"
        rowActions={rowActions}
        renderExpanded={p => <ExpandedProject project={p} onProposal={setProposalProject} />}
        toolbar={
          <Btn variant="primary" size="md" onClick={handleNew}>
            <Plus className="size-3.5" />
            Νέο Έργο
          </Btn>
        }
      />

      {/* Dialogs */}
      <ProjectDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        project={editingProjectRow}
        users={users}
        customerOptions={customerOptions}
        onSaved={handleSaved}
      />

      {aiProject && (
        <AiAnalysisDialog
          surveyId={aiProject.id}
          surveyName={aiProject.name}
          customerName={aiProject.customer.name ?? ""}
          sections={aiProject.sections.length > 0 ? aiProject.sections : ["hardware_network", "software", "web_ecommerce", "compliance", "iot_ai"]}
          onClose={() => setAiProject(null)}
          onProposalCreated={() => { setAiProject(null) }}
        />
      )}

      {proposalProject && (
        <SurveyProposalModal
          open={Boolean(proposalProject)}
          onClose={() => setProposalProject(null)}
          survey={proposalProject}
          users={users}
        />
      )}
    </div>
  )
}
