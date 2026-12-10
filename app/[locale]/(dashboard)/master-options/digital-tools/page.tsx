import { db } from "@/lib/db"
import { PageHeader } from "@/components/admin/page"
import { DigitalToolsTable } from "@/components/master-options/digital-tools-table"

export const metadata = { title: "Digital Tools" }

export default async function DigitalToolsPage() {
  const tools = await db.digitalTool.findMany({ orderBy: { name: "asc" } })

  return (
    <div className="space-y-4 w-full">
      <PageHeader
        title={<>Digital Tools</>}
        description={<>{tools.length} tool{tools.length !== 1 ? "s" : ""} · analytics, SEO suites, ads platforms and marketing automation</>}
      />
      <DigitalToolsTable initialTools={tools} />
    </div>
  )
}
