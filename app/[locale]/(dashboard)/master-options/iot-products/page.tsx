import { db } from "@/lib/db"
import { PageHeader } from "@/components/admin/page"
import { IotProductsTable } from "@/components/master-options/iot-products-table"

export const metadata = { title: "IoT Products" }

export default async function IotProductsPage() {
  const [products, categories] = await Promise.all([
    db.iotProduct.findMany({
      orderBy: [{ category: { name: "asc" } }, { modelName: "asc" }],
      include: { category: { select: { id: true, name: true } } },
    }),
    db.iotCategory.findMany({ orderBy: { name: "asc" } }),
  ])

  return (
    <div className="space-y-4 w-full">
      <PageHeader
        title={<>IoT Products</>}
        description={<>{products.length} product{products.length !== 1 ? "s" : ""} · Milesight LoRaWAN sensors, gateways and AI vision devices</>}
      />
      <IotProductsTable initialProducts={products} categories={categories} />
    </div>
  )
}
