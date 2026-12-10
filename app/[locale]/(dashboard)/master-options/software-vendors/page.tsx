import { db } from "@/lib/db"
import { PageHeader } from "@/components/admin/page"
import { SoftwareVendorsTable } from "@/components/master-options/software-vendors-table"

export const metadata = { title: "Software Vendors" }

export default async function SoftwareVendorsPage() {
  const vendors = await db.softwareVendor.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true } } },
  })

  return (
    <div className="space-y-4 w-full">
      <PageHeader
        title={<>Software Vendors</>}
        description={<>{vendors.length} vendor{vendors.length !== 1 ? "s" : ""} · manage software companies and their products</>}
      />
      <SoftwareVendorsTable initialVendors={vendors} />
    </div>
  )
}
