import { db } from "@/lib/db"
import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { RbacMatrix } from "@/components/roles/rbac-matrix"
import { RBAC_MATRIX_RESOURCES } from "@/lib/rbac-resources"
import { PageHeader } from "@/components/admin/page"
import { ShieldCheck } from "lucide-react"

export const metadata = { title: "Roles & Permissions" }

interface RolesPageProps {
  params: Promise<{ locale: string }>
}

export default async function RolesPage({ params }: RolesPageProps) {
  const { locale } = await params

  const session = await auth()
  if (!session) redirect(`/${locale}/login`)

  const currentUser = session.user as { role?: string }
  if (currentUser.role !== "ADMIN") redirect(`/${locale}/dashboard`)

  const rows = await db.rolePermission.findMany({
    orderBy: [{ role: "asc" }, { resource: "asc" }],
  })

  return (
    <div className="space-y-4 w-full">
      <PageHeader title="Roles & Permissions" description="Configure what each role can read, add, edit, or delete. ADMIN always has full access." icon={ShieldCheck} />
      <RbacMatrix initialRows={rows} resources={RBAC_MATRIX_RESOURCES} />
    </div>
  )
}
