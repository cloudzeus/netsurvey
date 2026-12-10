import { db } from "@/lib/db"
import { BackupsClient, type BackupRow } from "@/components/backups/backups-client"
import { PageHeader } from "@/components/admin/page"
import { Database } from "lucide-react"

export const metadata = { title: "Database Backups" }

export default async function BackupsPage() {
  const backups = await db.databaseBackup.findMany({
    orderBy: { createdAt: "desc" },
  })

  const rows: BackupRow[] = backups.map((b) => ({
    id: b.id,
    filename: b.filename,
    bunnyUrl: b.bunnyUrl ?? null,
    fileSizeBytes: b.fileSizeBytes ? Number(b.fileSizeBytes) : null,
    status: b.status,
    notes: b.notes ?? null,
    createdAt: b.createdAt.toISOString(),
    completedAt: b.completedAt?.toISOString() ?? null,
    restoredAt: b.restoredAt?.toISOString() ?? null,
  }))

  return (
    <div className="space-y-4">
      <PageHeader title="Database Backups" description="Create and restore MySQL backups stored on Bunny CDN" icon={Database} />
      <BackupsClient initialBackups={rows} />
    </div>
  )
}
