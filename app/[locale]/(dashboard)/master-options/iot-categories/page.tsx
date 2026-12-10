import { db } from "@/lib/db"
import { PageHeader } from "@/components/admin/page"
import { IotCategoriesTable } from "@/components/master-options/iot-categories-table"

export const metadata = { title: "IoT Categories" }

export default async function IotCategoriesPage() {
  const categories = await db.iotCategory.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true } } },
  })

  return (
    <div className="space-y-4 w-full">
      <PageHeader
        title={<>IoT Categories</>}
        description={<>{categories.length} categor{categories.length !== 1 ? "ies" : "y"} · organize IoT and computer vision product groups</>}
      />
      <IotCategoriesTable initialCategories={categories} />
    </div>
  )
}
