import { db } from "@/lib/db"
import { PageHeader } from "@/components/admin/page"
import { WebPlatformsTable } from "@/components/master-options/web-platforms-table"

export const metadata = { title: "Web Platforms" }

export default async function WebPlatformsPage() {
  const platforms = await db.webPlatform.findMany({ orderBy: { name: "asc" } })

  return (
    <div className="space-y-4 w-full">
      <PageHeader
        title={<>Web Platforms</>}
        description={<>{platforms.length} platform{platforms.length !== 1 ? "s" : ""} · CMS, e-commerce engines and website builders</>}
      />
      <WebPlatformsTable initialPlatforms={platforms} />
    </div>
  )
}
