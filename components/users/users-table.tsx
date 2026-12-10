"use client"

import { useState, useTransition, useRef } from "react"
import Image from "next/image"
import { format } from "date-fns"
import {
  UserPlus, X, Eye, EyeOff, Camera, Loader2,
  Pencil, Copy, Trash2,
} from "lucide-react"
import { Btn } from "@/components/ui/btn"
import { DataTable, type DataColumn, type RowAction } from "@/components/ui/data-table"
import { createUser, updateUser, deleteUser, deleteUsers } from "@/app/[locale]/(dashboard)/users/actions"

// ─── Types ────────────────────────────────────────────────────────────────────

type User = {
  id: string
  name: string | null
  email: string
  role: string
  image: string | null
  jobPosition: string | null
  phone: string | null
  mobile: string | null
  address: string | null
  city: string | null
  zip: string | null
  createdAt: Date
  updatedAt: Date
}

const ROLES = ["ADMIN", "OPERATOR", "VIEWER"] as const
type Role = (typeof ROLES)[number]

const ROLE_COLORS: Record<Role, { bg: string; fg: string }> = {
  ADMIN:    { bg: "#ede9fe", fg: "#6d28d9" },
  OPERATOR: { bg: "#dbeafe", fg: "#1d4ed8" },
  VIEWER:   { bg: "#f3f4f6", fg: "#374151" },
}

// ─── Primitives ───────────────────────────────────────────────────────────────

function RoleBadge({ role }: { role: string }) {
  const c = ROLE_COLORS[role as Role] ?? { bg: "#f3f4f6", fg: "#374151" }
  return (
    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[length:var(--fs-11)] font-semibold"
      style={{ background: c.bg, color: c.fg }}>
      {role}
    </span>
  )
}

function ModalHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-[length:var(--fs-15)] font-semibold" style={{ color: "var(--foreground)" }}>{title}</h2>
      <button onClick={onClose} className="p-1 rounded" style={{ color: "var(--foreground-muted)" }}>
        <X className="size-4" />
      </button>
    </div>
  )
}

function ErrorBanner({ msg }: { msg: string }) {
  return (
    <p className="text-[length:var(--fs-12)] px-3 py-2 rounded-lg"
      style={{ background: "var(--danger-light)", color: "var(--danger-fg)" }}>
      {msg}
    </p>
  )
}

function SectionDivider({ title }: { title: string }) {
  return (
    <div className="col-span-2 pt-2">
      <p className="text-[length:var(--fs-10)] font-semibold uppercase tracking-widest"
        style={{ color: "var(--foreground-muted)" }}>{title}</p>
      <div className="mt-1.5" style={{ height: 1, background: "var(--border)" }} />
    </div>
  )
}

function Field({ label, children, span2 }: { label: string; children: React.ReactNode; span2?: boolean }) {
  return (
    <div className={`space-y-1${span2 ? " col-span-2" : ""}`}>
      <label className="text-[length:var(--fs-11)] font-semibold uppercase tracking-wide"
        style={{ color: "var(--foreground-muted)" }}>{label}</label>
      {children}
    </div>
  )
}

function Input({ value, onChange, placeholder, type = "text", disabled }: {
  value: string; onChange?: (v: string) => void
  placeholder?: string; type?: string; disabled?: boolean
}) {
  return (
    <input type={type} value={value} onChange={e => onChange?.(e.target.value)}
      placeholder={placeholder} disabled={disabled} className="input-field"
      style={disabled ? { opacity: 0.5, cursor: "not-allowed" } : {}} />
  )
}

function PasswordInput({ value, onChange, placeholder = "••••••••" }: {
  value: string; onChange: (v: string) => void; placeholder?: string
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input type={show ? "text" : "password"} value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder} className="input-field pr-9" />
      <button type="button" onClick={() => setShow(s => !s)}
        className="absolute right-2.5 top-1/2 -translate-y-1/2"
        style={{ color: "var(--foreground-muted)" }}>
        {show ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
      </button>
    </div>
  )
}

// ─── Avatar upload ────────────────────────────────────────────────────────────

function AvatarUpload({ userId, image, initials, onUploaded }: {
  userId: string; image: string | null; initials: string; onUploaded: (url: string | null) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")

  async function handleFile(file: File) {
    setError(""); setUploading(true)
    const fd = new FormData(); fd.append("avatar", file)
    try {
      const res = await fetch(`/api/users/${userId}/avatar`, { method: "POST", body: fd })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? "Upload failed"); return }
      onUploaded(data.image)
    } catch { setError("Upload failed") }
    finally { setUploading(false) }
  }

  async function removeAvatar() {
    setUploading(true)
    try {
      await fetch(`/api/users/${userId}/avatar`, { method: "DELETE" })
      onUploaded(null)
    } finally { setUploading(false) }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative group">
        <div className="size-20 rounded-full overflow-hidden flex items-center justify-center text-[length:var(--fs-20)] font-bold text-white"
          style={{ background: "linear-gradient(135deg, #2b3a86, #8b5cf6)" }}>
          {image
            ? <Image src={image} alt="avatar" width={80} height={80}
                className="object-cover w-full h-full" unoptimized />
            : initials}
        </div>
        <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading}
          className="absolute inset-0 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          style={{ background: "rgba(0,0,0,0.45)" }}>
          {uploading
            ? <Loader2 className="size-5 text-white animate-spin" />
            : <Camera className="size-5 text-white" />}
        </button>
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
      </div>

      <div className="flex items-center gap-2 text-[length:var(--fs-12)]">
        <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading}
          style={{ color: "var(--primary)" }}>
          {image ? "Change photo" : "Upload photo"}
        </button>
        {image && <>
          <span style={{ color: "var(--border-strong)" }}>·</span>
          <button type="button" onClick={removeAvatar} disabled={uploading}
            style={{ color: "var(--danger)" }}>Remove</button>
        </>}
      </div>
      {error && <p className="text-[length:var(--fs-11)]" style={{ color: "var(--danger)" }}>{error}</p>}
      <p className="text-[length:var(--fs-11)]" style={{ color: "var(--foreground-subtle)" }}>
        JPEG · PNG · WebP · GIF — max 5 MB
      </p>
    </div>
  )
}

// ─── Add user dialog ──────────────────────────────────────────────────────────

function AddUserDialog({ onSuccess }: { onSuccess: (user: User) => void }) {
  const [open, setOpen]         = useState(false)
  const [name, setName]         = useState("")
  const [email, setEmail]       = useState("")
  const [password, setPassword] = useState("")
  const [role, setRole]         = useState<Role>("VIEWER")
  const [error, setError]       = useState("")
  const [pending, start]        = useTransition()

  function reset() { setName(""); setEmail(""); setPassword(""); setRole("VIEWER"); setError("") }
  function close() { reset(); setOpen(false) }

  function submit() {
    if (!email)    { setError("Email is required"); return }
    if (!password) { setError("Password is required"); return }
    start(async () => {
      const res = await createUser({ name, email, password, role })
      if (res.error) { setError(res.error); return }
      onSuccess(res.user!)
      close()
    })
  }

  return (
    <>
      <Btn variant="primary" size="sm" onClick={() => setOpen(true)}>
        <UserPlus className="size-3.5 mr-1.5" />Add user
      </Btn>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.5)" }}>
          <div className="modal-card w-full max-w-lg space-y-5">
            <ModalHeader title="Add new user" onClose={close} />
            {error && <ErrorBanner msg={error} />}

            <div className="grid grid-cols-2 gap-3">
              <SectionDivider title="Account" />
              <Field label="Full name">
                <Input value={name} onChange={setName} placeholder="Jane Smith" />
              </Field>
              <Field label="Role">
                <select value={role} onChange={e => setRole(e.target.value as Role)} className="input-field">
                  {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </Field>
              <Field label="Email *" span2>
                <Input value={email} onChange={setEmail} placeholder="jane@company.com" type="email" />
              </Field>

              <SectionDivider title="Password" />
              <Field label="Password *" span2>
                <PasswordInput value={password} onChange={setPassword} />
              </Field>
              <p className="col-span-2 text-[length:var(--fs-11)] -mt-1" style={{ color: "var(--foreground-subtle)" }}>
                The user can change their password after first login.
              </p>
            </div>

            <div className="flex gap-2 justify-end">
              <Btn variant="secondary" size="sm" onClick={close}>Cancel</Btn>
              <Btn variant="primary" size="sm" loading={pending} onClick={submit}>Create user</Btn>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

// ─── Edit user dialog ─────────────────────────────────────────────────────────

function EditDialog({ user, onSuccess, onClose }: {
  user: User; onSuccess: (u: User) => void; onClose: () => void
}) {
  const [image,       setImage]       = useState(user.image)
  const [name,        setName]        = useState(user.name ?? "")
  const [role,        setRole]        = useState<Role>(user.role as Role)
  const [jobPosition, setJobPosition] = useState(user.jobPosition ?? "")
  const [phone,       setPhone]       = useState(user.phone ?? "")
  const [mobile,      setMobile]      = useState(user.mobile ?? "")
  const [address,     setAddress]     = useState(user.address ?? "")
  const [city,        setCity]        = useState(user.city ?? "")
  const [zip,         setZip]         = useState(user.zip ?? "")
  const [password,    setPassword]    = useState("")
  const [error,       setError]       = useState("")
  const [pending,     start]          = useTransition()

  const initials = (user.name ?? user.email).slice(0, 2).toUpperCase()

  function submit() {
    start(async () => {
      const res = await updateUser(user.id, {
        name, role, jobPosition, phone, mobile, address, city, zip,
        ...(password ? { password } : {}),
      })
      if (res.error) { setError(res.error); return }
      onSuccess({ ...res.user!, image })
      onClose()
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.5)" }}>
      <div className="modal-card w-full max-w-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        <ModalHeader title="Edit user" onClose={onClose} />
        {error && <ErrorBanner msg={error} />}

        {/* Avatar */}
        <AvatarUpload
          userId={user.id} image={image} initials={initials}
          onUploaded={url => setImage(url)}
        />

        <div className="grid grid-cols-2 gap-3">
          {/* ── Account ── */}
          <SectionDivider title="Account" />
          <Field label="Full name">
            <Input value={name} onChange={setName} placeholder="Jane Smith" />
          </Field>
          <Field label="Role">
            <select value={role} onChange={e => setRole(e.target.value as Role)} className="input-field">
              {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </Field>
          <Field label="Email">
            <Input value={user.email} disabled />
          </Field>
          <Field label="Job position">
            <Input value={jobPosition} onChange={setJobPosition} placeholder="e.g. Sales Manager" />
          </Field>

          {/* ── Contact ── */}
          <SectionDivider title="Contact" />
          <Field label="Phone">
            <Input value={phone} onChange={setPhone} placeholder="+30 210 0000000" type="tel" />
          </Field>
          <Field label="Mobile">
            <Input value={mobile} onChange={setMobile} placeholder="+30 697 0000000" type="tel" />
          </Field>

          {/* ── Address ── */}
          <SectionDivider title="Address" />
          <Field label="Street address" span2>
            <Input value={address} onChange={setAddress} placeholder="123 Main St" />
          </Field>
          <Field label="City">
            <Input value={city} onChange={setCity} placeholder="Athens" />
          </Field>
          <Field label="ZIP / Postal code">
            <Input value={zip} onChange={setZip} placeholder="10431" />
          </Field>

          {/* ── Security ── */}
          <SectionDivider title="Security" />
          <Field label="New password" span2>
            <PasswordInput value={password} onChange={setPassword} placeholder="Leave blank to keep current password" />
          </Field>
        </div>

        <div className="flex gap-2 justify-end">
          <Btn variant="secondary" size="sm" onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" size="sm" loading={pending} onClick={submit}>Save changes</Btn>
        </div>
      </div>
    </div>
  )
}

// ─── Delete confirm ───────────────────────────────────────────────────────────

function DeleteConfirm({ user, onSuccess, onClose }: {
  user: User; onSuccess: (id: string) => void; onClose: () => void
}) {
  const [error, setError] = useState("")
  const [pending, start]  = useTransition()

  function confirm() {
    start(async () => {
      const res = await deleteUser(user.id)
      if (res.error) { setError(res.error); return }
      onSuccess(user.id); onClose()
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.5)" }}>
      <div className="modal-card w-full max-w-sm space-y-4">
        <h2 className="text-[length:var(--fs-15)] font-semibold" style={{ color: "var(--foreground)" }}>Delete user?</h2>
        <p className="text-[length:var(--fs-13)]" style={{ color: "var(--foreground-muted)" }}>
          <strong style={{ color: "var(--foreground)" }}>{user.email}</strong> will be permanently removed.
        </p>
        {error && <ErrorBanner msg={error} />}
        <div className="flex gap-2 justify-end">
          <Btn variant="secondary" size="sm" onClick={onClose}>Cancel</Btn>
          <Btn variant="danger" size="sm" loading={pending} onClick={confirm}>Delete</Btn>
        </div>
      </div>
    </div>
  )
}

// ─── Bulk delete confirm ──────────────────────────────────────────────────────

function BulkDeleteConfirm({ count, onConfirm, onClose, loading }: {
  count: number; onConfirm: () => void; onClose: () => void; loading: boolean
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.5)" }}>
      <div className="modal-card w-full max-w-sm space-y-4">
        <h2 className="text-[length:var(--fs-15)] font-semibold" style={{ color: "var(--foreground)" }}>
          Delete {count} user{count !== 1 ? "s" : ""}?
        </h2>
        <p className="text-[length:var(--fs-13)]" style={{ color: "var(--foreground-muted)" }}>
          This permanently removes the selected users. Cannot be undone.
        </p>
        <div className="flex gap-2 justify-end">
          <Btn variant="secondary" size="sm" onClick={onClose}>Cancel</Btn>
          <Btn variant="danger" size="sm" loading={loading} onClick={onConfirm}>
            Delete {count} user{count !== 1 ? "s" : ""}
          </Btn>
        </div>
      </div>
    </div>
  )
}

// ─── Row avatar + name cell ─────────────────────────────────────────────────────

function UserAvatar({ user }: { user: User }) {
  const initials = (user.name ?? user.email).slice(0, 2).toUpperCase()
  return (
    <div className="size-8 rounded-full overflow-hidden flex-shrink-0 flex items-center justify-center text-[length:var(--fs-11)] font-bold text-white"
      style={{ background: "linear-gradient(135deg, #2b3a86, #8b5cf6)" }}>
      {user.image
        ? <Image src={user.image} alt="" width={32} height={32} className="object-cover w-full h-full" unoptimized />
        : initials}
    </div>
  )
}

function NameCell({ user, currentUserId }: { user: User; currentUserId: string }) {
  return (
    <div className="flex items-center gap-3">
      <UserAvatar user={user} />
      <div className="min-w-0">
        <p className="font-medium truncate" style={{ color: "var(--foreground)" }}>
          {user.name ?? "—"}
          {user.id === currentUserId && (
            <span className="ml-2 text-[length:var(--fs-10)] font-semibold px-1.5 py-0.5 rounded"
              style={{ background: "var(--primary-light)", color: "var(--primary)" }}>you</span>
          )}
        </p>
        <p className="text-[length:var(--fs-11)] truncate" style={{ color: "var(--foreground-muted)" }}>{user.email}</p>
      </div>
    </div>
  )
}

const mutedText = (v: string | null) =>
  <span className="text-[length:var(--fs-12)]" style={{ color: v ? "var(--foreground-muted)" : "var(--foreground-subtle)" }}>{v || "—"}</span>

// ─── Main ─────────────────────────────────────────────────────────────────────

export function UsersTable({ users: initial, currentUserId }: {
  users: User[]; currentUserId: string
}) {
  const [users,    setUsers]   = useState(initial)
  const [editing,  setEditing] = useState<User | null>(null)
  const [deleting, setDeleting]= useState<User | null>(null)
  const [bulk,     setBulk]    = useState<{ ids: string[]; clear: () => void } | null>(null)
  const [bulkPend, startBulk]  = useTransition()

  const columns: DataColumn<User>[] = [
    { key: "name", label: "Name", sortable: true, alwaysVisible: true, width: 240,
      sortValue: u => (u.name ?? u.email).toLowerCase(),
      exportValue: u => `${u.name ?? ""} <${u.email}>`,
      render: u => <NameCell user={u} currentUserId={currentUserId} /> },
    { key: "jobPosition", label: "Position", sortable: true, width: 160,
      sortValue: u => u.jobPosition ?? "", exportValue: u => u.jobPosition ?? "",
      render: u => mutedText(u.jobPosition) },
    { key: "role", label: "Role", sortable: true, width: 110,
      sortValue: u => u.role, exportValue: u => u.role,
      render: u => <RoleBadge role={u.role} /> },
    { key: "phone", label: "Phone", width: 150, exportValue: u => u.phone ?? "",
      render: u => mutedText(u.phone) },
    { key: "mobile", label: "Mobile", width: 150, defaultVisible: false, exportValue: u => u.mobile ?? "",
      render: u => mutedText(u.mobile) },
    { key: "address", label: "Address", width: 190, defaultVisible: false, exportValue: u => u.address ?? "",
      render: u => mutedText(u.address) },
    { key: "city", label: "City", sortable: true, width: 130, defaultVisible: false,
      sortValue: u => u.city ?? "", exportValue: u => u.city ?? "",
      render: u => mutedText(u.city) },
    { key: "zip", label: "ZIP", width: 90, defaultVisible: false, exportValue: u => u.zip ?? "",
      render: u => mutedText(u.zip) },
    { key: "createdAt", label: "Created", sortable: true, width: 120,
      sortValue: u => new Date(u.createdAt).getTime(),
      exportValue: u => format(new Date(u.createdAt), "d MMM yyyy"),
      render: u => mutedText(format(new Date(u.createdAt), "d MMM yyyy")) },
  ]

  const rowActions = (u: User): RowAction<User>[] => [
    { label: "Edit user", icon: Pencil, onSelect: () => setEditing(u) },
    { label: "Copy email", icon: Copy, onSelect: () => navigator.clipboard.writeText(u.email) },
    ...(u.id === currentUserId ? [] : [
      { label: "Delete user", icon: Trash2, danger: true, separatorBefore: true,
        onSelect: () => setDeleting(u) } as RowAction<User>,
    ]),
  ]

  function confirmBulk() {
    if (!bulk) return
    startBulk(async () => {
      await deleteUsers(bulk.ids)
      setUsers(prev => prev.filter(u => !bulk.ids.includes(u.id)))
      bulk.clear()
      setBulk(null)
    })
  }

  return (
    <>
      <DataTable<User>
        tableId="users"
        columns={columns}
        rows={users}
        getRowId={u => u.id}
        selectable
        exportName="Users"
        emptyMessage="No users yet. Add the first one above."
        rowActions={rowActions}
        bulkActions={(ids, clear) => {
          const deletable = ids.filter(id => id !== currentUserId)
          if (deletable.length === 0) return null
          return (
            <button onClick={() => setBulk({ ids: deletable, clear })}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[length:var(--fs-12)] font-medium"
              style={{ background: "var(--danger-light)", color: "var(--danger-fg)", border: "1px solid #fca5a5" }}>
              <Trash2 className="size-3.5" />Delete selected ({deletable.length})
            </button>
          )
        }}
        toolbar={<AddUserDialog onSuccess={u => setUsers(prev => [...prev, u])} />}
      />

      {editing && (
        <EditDialog user={editing}
          onSuccess={u => setUsers(prev => prev.map(x => x.id === u.id ? u : x))}
          onClose={() => setEditing(null)} />
      )}
      {deleting && (
        <DeleteConfirm user={deleting}
          onSuccess={id => setUsers(prev => prev.filter(x => x.id !== id))}
          onClose={() => setDeleting(null)} />
      )}
      {bulk && (
        <BulkDeleteConfirm count={bulk.ids.length} onConfirm={confirmBulk}
          onClose={() => setBulk(null)} loading={bulkPend} />
      )}

      <style>{`
        .input-field {
          width: 100%;
          padding: 7px 10px;
          border-radius: var(--radius-md);
          border: 1px solid var(--border-strong);
          background: var(--background);
          color: var(--foreground);
          font-size: 13px;
          outline: none;
          transition: border-color 150ms;
        }
        .input-field:focus {
          border-color: var(--primary);
          box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary) 12%, transparent);
        }
        .input-field::placeholder { color: var(--foreground-subtle); }
        .modal-card {
          background: var(--surface);
          border: 1px solid var(--border);
          box-shadow: var(--shadow-xl);
          border-radius: var(--radius-xl);
          padding: 24px;
        }
      `}</style>
    </>
  )
}
