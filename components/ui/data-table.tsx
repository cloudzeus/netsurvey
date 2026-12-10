"use client"

/**
 * DataTable — shared, generic data table for the whole app.
 *
 * Built on useTablePrefs (localStorage-persisted column visibility / page size /
 * column widths). Styling mirrors the WWA design-system tokens in globals.css.
 *
 * Features: sorting · pagination · column visibility · column resize ·
 * row selection · per-row actions dropdown (→ parent-controlled modals) ·
 * expandable rows · inline cell editing · Excel + PDF export.
 *
 * Data fetching stays in server components; this is the client island that
 * receives already-loaded rows.
 *
 * Usage:
 *   <DataTable
 *     tableId="customers"
 *     columns={columns}
 *     rows={rows}
 *     getRowId={(r) => r.id}
 *     rowActions={(r) => [{ label: "Επεξεργασία", onSelect: () => setEditing(r) }]}
 *     exportName="Πελάτες"
 *     toolbar={<AddButton />}
 *   />
 */

import {
  useState, useMemo, useRef, useCallback, useEffect, Fragment, type ReactNode, type ElementType,
} from "react"
import * as DropdownMenu from "@radix-ui/react-dropdown-menu"
import * as Checkbox from "@radix-ui/react-checkbox"
import {
  MoreHorizontal, ChevronUp, ChevronDown, ChevronsUpDown, Columns3, Check,
  ChevronLeft, ChevronRight, ChevronRight as ChevronExpand, Download, FileSpreadsheet, FileText,
} from "lucide-react"
import { useTablePrefs, PAGE_SIZES, type PageSize } from "@/hooks/use-table-prefs"

// ─── Types ──────────────────────────────────────────────────────────────────

export type SortDir = "asc" | "desc"

export type DataColumn<T> = {
  key: string
  label: string
  sortable?: boolean
  defaultVisible?: boolean
  alwaysVisible?: boolean
  width?: number
  align?: "left" | "right" | "center"
  /** Cell content (JSX). Falls back to String(row[key]). */
  render?: (row: T) => ReactNode
  /** Value used for sorting. Falls back to the rendered/raw value. */
  sortValue?: (row: T) => string | number | Date | null | undefined
  /** Plain value for Excel/PDF export. Falls back to raw field. */
  exportValue?: (row: T) => string | number | null | undefined
  /** Enables double-click inline editing on this column. */
  editable?: {
    type?: "text" | "number"
    onCommit: (row: T, value: string) => void | Promise<void>
  }
}

export type RowAction<T> = {
  label: string
  icon?: ElementType
  onSelect: (row: T) => void
  danger?: boolean
  separatorBefore?: boolean
}

export interface DataTableProps<T> {
  tableId: string
  columns: DataColumn<T>[]
  rows: T[]
  getRowId: (row: T) => string
  rowActions?: (row: T) => RowAction<T>[]
  renderExpanded?: (row: T) => ReactNode
  selectable?: boolean
  onSelectionChange?: (ids: string[]) => void
  /** Right-side toolbar content (e.g. an "Add" button). */
  toolbar?: ReactNode
  /** Left-side toolbar label; receives the total row count. */
  title?: (count: number) => ReactNode
  emptyMessage?: string
  /** Enables Excel + PDF export; used as file name / document title. */
  exportName?: string
  defaultPageSize?: PageSize
}

// ─── Small pieces ─────────────────────────────────────────────────────────────

function RowCheckbox({
  checked, onCheckedChange,
}: { checked: boolean | "indeterminate"; onCheckedChange: () => void }) {
  return (
    <Checkbox.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      onClick={(e) => e.stopPropagation()}
      className="flex items-center justify-center flex-shrink-0"
      style={{
        width: 16, height: 16, borderRadius: 4,
        border: `1.5px solid ${checked ? "var(--primary)" : "var(--border-strong)"}`,
        background: checked && checked !== "indeterminate" ? "var(--primary)"
          : checked === "indeterminate" ? "var(--primary)" : "transparent",
      }}
    >
      <Checkbox.Indicator>
        {checked === "indeterminate"
          ? <div style={{ width: 8, height: 2, background: "#fff", borderRadius: 1 }} />
          : <Check className="size-2.5" color="white" strokeWidth={3} />}
      </Checkbox.Indicator>
    </Checkbox.Root>
  )
}

function SortHeader<T>({ col, sortBy, sortDir, onSort }: {
  col: DataColumn<T>; sortBy: string | null; sortDir: SortDir; onSort: (k: string) => void
}) {
  const active = sortBy === col.key
  return (
    <button
      onClick={() => col.sortable && onSort(col.key)}
      className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider select-none"
      style={{
        color: active ? "var(--foreground)" : "var(--foreground-muted)",
        cursor: col.sortable ? "pointer" : "default",
        marginLeft: col.align === "right" ? "auto" : undefined,
      }}
    >
      {col.label}
      {col.sortable && (active
        ? sortDir === "asc" ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />
        : <ChevronsUpDown className="size-3 opacity-30" />)}
    </button>
  )
}

function ResizeHandle({ colKey, width, onResize }: {
  colKey: string; width: number; onResize: (k: string, w: number) => void
}) {
  const startX = useRef(0)
  const startW = useRef(0)
  const onMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation()
    startX.current = e.clientX; startW.current = width
    function onMove(ev: MouseEvent) {
      onResize(colKey, Math.max(60, startW.current + (ev.clientX - startX.current)))
    }
    function onUp() {
      document.removeEventListener("mousemove", onMove)
      document.removeEventListener("mouseup", onUp)
      document.body.style.cursor = ""; document.body.style.userSelect = ""
    }
    document.body.style.cursor = "col-resize"; document.body.style.userSelect = "none"
    document.addEventListener("mousemove", onMove)
    document.addEventListener("mouseup", onUp)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colKey, onResize])
  return (
    <div
      onMouseDown={onMouseDown}
      title="Σύρετε για αλλαγή πλάτους"
      style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 6, cursor: "col-resize", zIndex: 10, borderRadius: 2, transition: "background 120ms" }}
      onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "var(--primary)")}
      onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "transparent")}
    />
  )
}

function ColumnPicker<T>({ columns, visible, onToggle }: {
  columns: DataColumn<T>[]; visible: Set<string>; onToggle: (k: string) => void
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium"
          style={{ border: "1px solid var(--border)", background: "var(--surface)", color: "var(--foreground-muted)" }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "var(--foreground)")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "var(--foreground-muted)")}>
          <Columns3 className="size-3.5" />Στήλες
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6}
          style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--shadow-lg)", padding: 6, minWidth: 180, zIndex: 100 }}>
          <p className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "var(--foreground-muted)" }}>Ορατές στήλες</p>
          {columns.map((col) => {
            const on = visible.has(col.key)
            return (
              <DropdownMenu.CheckboxItem key={col.key} checked={on}
                onCheckedChange={() => onToggle(col.key)} disabled={col.alwaysVisible === true}
                onSelect={(e) => e.preventDefault()}
                className="flex items-center gap-2.5 px-2 py-1.5 rounded-md text-[13px] cursor-pointer outline-none select-none"
                style={{ color: col.alwaysVisible ? "var(--foreground-subtle)" : "var(--foreground)" }}
                onMouseEnter={(e) => { if (!col.alwaysVisible) (e.currentTarget as HTMLElement).style.background = "var(--muted)" }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent" }}>
                <div style={{ width: 14, height: 14, borderRadius: 3, flexShrink: 0, border: `1.5px solid ${on ? "var(--primary)" : "var(--border-strong)"}`, background: on ? "var(--primary)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {on && <Check className="size-2" color="white" strokeWidth={3} />}
                </div>
                {col.label}
                {col.alwaysVisible && <span className="ml-auto text-[10px]" style={{ color: "var(--foreground-subtle)" }}>locked</span>}
              </DropdownMenu.CheckboxItem>
            )
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function RowMenu<T>({ row, actions }: { row: T; actions: RowAction<T>[] }) {
  if (actions.length === 0) return null
  const itemStyle = (danger?: boolean) => ({
    display: "flex", alignItems: "center", gap: 8, padding: "6px 10px",
    borderRadius: 6, fontSize: 13, cursor: "pointer", outline: "none",
    color: danger ? "var(--danger)" : "var(--foreground)",
  } as const)
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button className="p-1.5 rounded-md" style={{ color: "var(--foreground-muted)" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--muted)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
          <MoreHorizontal className="size-4" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4}
          style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--shadow-lg)", padding: 6, minWidth: 170, zIndex: 100 }}>
          {actions.map((a, i) => {
            const Icon = a.icon
            return (
              <div key={i}>
                {a.separatorBefore && <DropdownMenu.Separator style={{ height: 1, background: "var(--border)", margin: "4px 0" }} />}
                <DropdownMenu.Item onSelect={() => a.onSelect(row)} style={itemStyle(a.danger)}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = a.danger ? "var(--danger-light)" : "var(--muted)")}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "transparent")}>
                  {Icon && <Icon className="size-3.5" />}{a.label}
                </DropdownMenu.Item>
              </div>
            )
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

// ─── Export helpers ───────────────────────────────────────────────────────────

function cellText<T>(col: DataColumn<T>, row: T): string {
  if (col.exportValue) { const v = col.exportValue(row); return v == null ? "" : String(v) }
  const raw = (row as Record<string, unknown>)[col.key]
  if (raw == null) return ""
  if (raw instanceof Date) return raw.toLocaleDateString("el-GR")
  if (typeof raw === "object") return ""
  return String(raw)
}

async function exportExcel<T>(name: string, cols: DataColumn<T>[], rows: T[]) {
  const ExcelJS = (await import("exceljs")).default
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet(name.slice(0, 31) || "Sheet1")
  ws.columns = cols.map((c) => ({ header: c.label, key: c.key, width: Math.min(40, Math.max(12, c.label.length + 4)) }))
  ws.getRow(1).font = { bold: true }
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF1FA" } }
  rows.forEach((r) => ws.addRow(Object.fromEntries(cols.map((c) => [c.key, cellText(c, r)]))))
  const buf = await wb.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }))
  const a = document.createElement("a")
  a.href = url; a.download = `${name || "export"}.xlsx`; a.click()
  URL.revokeObjectURL(url)
}

function exportPdf<T>(name: string, cols: DataColumn<T>[], rows: T[]) {
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]!))
  const head = cols.map((c) => `<th>${esc(c.label)}</th>`).join("")
  const body = rows.map((r) => `<tr>${cols.map((c) => `<td>${esc(cellText(c, r))}</td>`).join("")}</tr>`).join("")
  const html = `<!doctype html><html lang="el"><head><meta charset="utf-8"><title>${esc(name)}</title>
    <style>
      *{font-family:Roboto,system-ui,Arial,sans-serif}
      body{margin:24px;color:#222733}
      h1{font-size:16px;margin:0 0 4px}
      .meta{font-size:11px;color:#8a91a0;margin-bottom:14px}
      table{width:100%;border-collapse:collapse;font-size:11px}
      th{text-align:left;background:#eef1fa;color:#1b2559;padding:6px 8px;border:1px solid #e2e7f5;font-weight:700}
      td{padding:5px 8px;border:1px solid #eceef2}
      tr:nth-child(even) td{background:#fafbfc}
    </style></head><body>
    <h1>${esc(name)}</h1><div class="meta">${rows.length} εγγραφές · ${new Date().toLocaleDateString("el-GR")}</div>
    <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
    <script>window.onload=function(){setTimeout(function(){window.print()},200)}<\/script>
    </body></html>`
  const w = window.open("", "_blank")
  if (!w) return
  w.document.write(html); w.document.close()
}

function ExportMenu<T>({ name, cols, rows }: { name: string; cols: DataColumn<T>[]; rows: T[] }) {
  const itemStyle = { display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", borderRadius: 6, fontSize: 13, cursor: "pointer", outline: "none", color: "var(--foreground)" } as const
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium"
          style={{ border: "1px solid var(--border)", background: "var(--surface)", color: "var(--foreground-muted)" }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "var(--foreground)")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "var(--foreground-muted)")}>
          <Download className="size-3.5" />Εξαγωγή
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6}
          style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--shadow-lg)", padding: 6, minWidth: 160, zIndex: 100 }}>
          <DropdownMenu.Item onSelect={() => exportExcel(name, cols, rows)} style={itemStyle}
            onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "var(--muted)")}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "transparent")}>
            <FileSpreadsheet className="size-3.5" />Excel (.xlsx)
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => exportPdf(name, cols, rows)} style={itemStyle}
            onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "var(--muted)")}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "transparent")}>
            <FileText className="size-3.5" />PDF (εκτύπωση)
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

// ─── Inline-edit cell ──────────────────────────────────────────────────────────

function EditableCell<T>({ col, row }: { col: DataColumn<T>; row: T }) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState("")
  const start = () => { setVal(cellText(col, row)); setEditing(true) }
  const commit = async () => { setEditing(false); await col.editable!.onCommit(row, val) }
  if (editing) {
    return (
      <input autoFocus value={val} type={col.editable!.type ?? "text"}
        onChange={(e) => setVal(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") setEditing(false) }}
        style={{ width: "100%", padding: "3px 6px", fontSize: 13, borderRadius: 6, border: "1px solid var(--primary)", outline: "none", background: "var(--surface)", color: "var(--foreground)" }}
      />
    )
  }
  return (
    <div onDoubleClick={start} title="Διπλό κλικ για επεξεργασία" style={{ cursor: "text", minHeight: 20 }}>
      {col.render ? col.render(row) : cellText(col, row)}
    </div>
  )
}

// ─── Main ──────────────────────────────────────────────────────────────────────

export function DataTable<T>({
  tableId, columns, rows, getRowId, rowActions, renderExpanded,
  selectable = false, onSelectionChange, toolbar, title, emptyMessage = "Δεν υπάρχουν εγγραφές.",
  exportName, defaultPageSize = 25,
}: DataTableProps<T>) {
  const prefsCols = useMemo(
    () => columns.map((c) => ({ key: c.key, label: c.label, sortable: c.sortable, defaultVisible: c.defaultVisible ?? true, alwaysVisible: c.alwaysVisible })),
    [columns],
  )
  const defaultWidths = useMemo(
    () => Object.fromEntries(columns.filter((c) => c.width).map((c) => [c.key, c.width!])),
    [columns],
  )
  const { visibleCols, toggleCol, pageSize, setPageSize, colWidths, setColWidth, hydrated } =
    useTablePrefs(tableId, prefsCols, defaultPageSize, defaultWidths)

  const [sortBy, setSortBy] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<SortDir>("asc")
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  useEffect(() => { onSelectionChange?.(Array.from(selected)) }, [selected, onSelectionChange])

  const visibleColDefs = columns.filter((c) => visibleCols.has(c.key))
  const colByKey = useMemo(() => Object.fromEntries(columns.map((c) => [c.key, c])), [columns])

  const sorted = useMemo(() => {
    if (!sortBy) return rows
    const col = colByKey[sortBy]
    const val = (r: T) => {
      if (col?.sortValue) return col.sortValue(r)
      const raw = (r as Record<string, unknown>)[sortBy]
      return (raw ?? null) as string | number | Date | null
    }
    return [...rows].sort((a, b) => {
      const av = val(a), bv = val(b)
      if (av == null && bv == null) return 0
      if (av == null) return 1
      if (bv == null) return -1
      const cmp = av < bv ? -1 : av > bv ? 1 : 0
      return sortDir === "asc" ? cmp : -cmp
    })
  }, [rows, sortBy, sortDir, colByKey])

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageRows = sorted.slice((safePage - 1) * pageSize, safePage * pageSize)

  function handleSort(key: string) {
    setSortBy((prev) => { if (prev === key) setSortDir((d) => (d === "asc" ? "desc" : "asc")); return key })
    setPage(1)
  }

  const pageIds = pageRows.map(getRowId)
  const allPageSel = pageIds.length > 0 && pageIds.every((id) => selected.has(id))
  const someSel = pageIds.some((id) => selected.has(id))
  const toggleAll = () => setSelected((prev) => {
    const n = new Set(prev)
    allPageSel ? pageIds.forEach((id) => n.delete(id)) : pageIds.forEach((id) => n.add(id))
    return n
  })
  const toggleRow = (id: string) => setSelected((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  const toggleExpand = (id: string) => setExpanded((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })

  const leadCols = (selectable ? 1 : 0) + (renderExpanded ? 1 : 0)
  const totalColSpan = leadCols + visibleColDefs.length + (rowActions ? 1 : 0)

  return (
    <div className="rounded-xl overflow-hidden" style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow-xs)" }}>
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 px-4 py-3" style={{ borderBottom: "1px solid var(--border)" }}>
        <div className="flex items-center gap-3">
          {selectable && selected.size > 0 ? (
            <>
              <span className="text-[13px] font-medium" style={{ color: "var(--foreground)" }}>{selected.size} επιλεγμένα</span>
              <button onClick={() => setSelected(new Set())} className="text-[12px]" style={{ color: "var(--foreground-muted)" }}>Καθαρισμός</button>
            </>
          ) : (
            <p className="text-[12px] font-medium" style={{ color: "var(--foreground-muted)" }}>
              {title ? title(rows.length) : `${rows.length} εγγραφές`}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {exportName && <ExportMenu name={exportName} cols={visibleColDefs} rows={sorted} />}
          {hydrated && <ColumnPicker columns={columns} visible={visibleCols} onToggle={toggleCol} />}
          {toolbar}
        </div>
      </div>

      {/* Table */}
      {rows.length === 0 ? (
        <div className="py-16 text-center text-[13px]" style={{ color: "var(--foreground-muted)" }}>{emptyMessage}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="text-[13px]" style={{ borderCollapse: "collapse", tableLayout: "fixed", width: "100%" }}>
            <colgroup>
              {renderExpanded && <col style={{ width: 40 }} />}
              {selectable && <col style={{ width: 40 }} />}
              {visibleColDefs.map((col) => <col key={col.key} style={{ width: colWidths[col.key] ?? col.width ?? 140 }} />)}
              {rowActions && <col style={{ width: 44 }} />}
            </colgroup>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)", background: "var(--background)" }}>
                {renderExpanded && <th />}
                {selectable && (
                  <th className="pl-4 pr-2 py-3">
                    <RowCheckbox checked={allPageSel ? true : someSel ? "indeterminate" : false} onCheckedChange={toggleAll} />
                  </th>
                )}
                {visibleColDefs.map((col) => (
                  <th key={col.key} className="px-4 py-3" style={{ position: "relative", overflow: "hidden", textAlign: col.align ?? "left" }}>
                    <SortHeader col={col} sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                    <ResizeHandle colKey={col.key} width={colWidths[col.key] ?? col.width ?? 140} onResize={setColWidth} />
                  </th>
                ))}
                {rowActions && <th />}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row, i) => {
                const id = getRowId(row)
                const isSel = selected.has(id)
                const isExp = expanded.has(id)
                return (
                  <Fragment key={id}>
                    <tr style={{ borderBottom: i < pageRows.length - 1 || isExp ? "1px solid var(--border)" : "none", background: isSel ? "var(--primary-light)" : "transparent" }}>
                      {renderExpanded && (
                        <td className="pl-3 py-3">
                          <button onClick={() => toggleExpand(id)} className="p-1 rounded-md" style={{ color: "var(--foreground-muted)" }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = "var(--muted)")}
                            onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                            <ChevronExpand className="size-4" style={{ transform: isExp ? "rotate(90deg)" : "rotate(0)", transition: "transform 180ms" }} />
                          </button>
                        </td>
                      )}
                      {selectable && (
                        <td className="pl-4 pr-2 py-3"><RowCheckbox checked={isSel} onCheckedChange={() => toggleRow(id)} /></td>
                      )}
                      {visibleColDefs.map((col) => (
                        <td key={col.key} className="px-4 py-3" style={{ overflow: "hidden", textAlign: col.align ?? "left" }}>
                          {col.editable
                            ? <EditableCell col={col} row={row} />
                            : col.render ? col.render(row) : cellText(col, row)}
                        </td>
                      ))}
                      {rowActions && (
                        <td className="px-3 py-3"><RowMenu row={row} actions={rowActions(row)} /></td>
                      )}
                    </tr>
                    {renderExpanded && isExp && (
                      <tr style={{ borderBottom: i < pageRows.length - 1 ? "1px solid var(--border)" : "none", background: "var(--surface-2)" }}>
                        <td colSpan={totalColSpan} style={{ padding: 0 }}>{renderExpanded(row)}</td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {rows.length > 0 && (
        <div className="flex items-center justify-between px-4 py-3 gap-4" style={{ borderTop: "1px solid var(--border)" }}>
          <div className="flex items-center gap-2 text-[12px]" style={{ color: "var(--foreground-muted)" }}>
            <span>Ανά σελίδα</span>
            <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value) as PageSize); setPage(1) }}
              style={{ width: "auto", padding: "3px 8px", fontSize: 12, borderRadius: "var(--radius-md)", border: "1px solid var(--border-strong)", background: "var(--background)", color: "var(--foreground)", outline: "none" }}>
              {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2 text-[12px]" style={{ color: "var(--foreground-muted)" }}>
            <span>{(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, sorted.length)} από {sorted.length}</span>
            <button onClick={() => setPage((p) => p - 1)} disabled={safePage <= 1} className="p-1 rounded"
              style={{ color: safePage <= 1 ? "var(--foreground-subtle)" : "var(--foreground-muted)", cursor: safePage <= 1 ? "not-allowed" : "pointer" }}>
              <ChevronLeft className="size-4" />
            </button>
            <span style={{ color: "var(--foreground)", fontWeight: 500 }}>{safePage} / {totalPages}</span>
            <button onClick={() => setPage((p) => p + 1)} disabled={safePage >= totalPages} className="p-1 rounded"
              style={{ color: safePage >= totalPages ? "var(--foreground-subtle)" : "var(--foreground-muted)", cursor: safePage >= totalPages ? "not-allowed" : "pointer" }}>
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
