import { db } from "@/lib/db"
import { PageHeader } from "@/components/admin/page"
import { BrandsTable } from "@/components/master-options/brands-table"
import type { MasterCategory } from "@prisma/client"

export const metadata = { title: "Brands" }

export default async function BrandsPage() {
  const raw = await db.brand.findMany({ orderBy: { name: "asc" } })
  const brands = raw.map(b => ({
    ...b,
    categories: Array.isArray(b.categories) ? (b.categories as MasterCategory[]) : [],
  }))

  return (
    <div className="space-y-4 w-full">
      <PageHeader
        title={<>Brands</>}
        description={<>{brands.length} brand{brands.length !== 1 ? "s" : ""} · hardware & networking manufacturers</>}
      />
      <BrandsTable initialBrands={brands} />
    </div>
  )
}
