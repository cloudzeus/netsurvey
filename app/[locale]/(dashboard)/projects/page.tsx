import { db } from "@/lib/db"
import { ProjectsTable } from "@/components/site-survey/projects-table"
import { getTranslations } from "next-intl/server"
import { PageHeader } from "@/components/admin/page"
import { FolderKanban } from "lucide-react"

export const metadata = { title: "Projects" }
export const dynamic = "force-dynamic"

export default async function ProjectsPage() {
  const t = await getTranslations("projects")
  const [projects, users, customerOptions] = await Promise.all([
    db.siteSurvey.findMany({
      where: { type: "PROJECT" },
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { id: true, name: true } },
        surveyor: { select: { id: true, name: true, email: true } },
      },
    }),
    db.user.findMany({
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    }),
    db.customer.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ])

  const rows = projects.map((p) => ({
    ...p,
    date: p.date.toISOString(),
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    branchIds: p.branchIds as number[],
    sections: p.sections as string[],
    invitations: [],
  }))

  return (
    <div className="space-y-4">
      <PageHeader title={t("title")} description={t("description")} icon={FolderKanban} />
      <ProjectsTable projects={rows} users={users} customerOptions={customerOptions} />
    </div>
  )
}
