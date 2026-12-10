import { db } from "@/lib/db"
import { PageHeader } from "@/components/admin/page"
import { SoftwareProductsTable } from "@/components/master-options/software-products-table"

export const metadata = { title: "Software Products" }

export default async function SoftwareProductsPage() {
  const [products, vendors] = await Promise.all([
    db.softwareProduct.findMany({
      orderBy: [{ vendor: { name: "asc" } }, { name: "asc" }],
      include: { vendor: { select: { id: true, name: true } } },
    }),
    db.softwareVendor.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ])

  return (
    <div className="space-y-4 w-full">
      <PageHeader
        title={<>Software Products</>}
        description={<>{products.length} product{products.length !== 1 ? "s" : ""} · ERP, CRM, WMS and other business software</>}
      />
      <SoftwareProductsTable initialProducts={products} vendors={vendors} />
    </div>
  )
}
