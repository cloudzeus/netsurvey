import { db } from "@/lib/db"
import { CustomersTable } from "@/components/customers/customers-table"
import type { CustomerRow } from "@/components/customers/customer-dialog"
import { PageHeader } from "@/components/admin/page"
import { Users2 } from "lucide-react"

export const metadata = { title: "Customers" }

export default async function CustomersPage() {
  const [customers, total, users] = await Promise.all([
    db.customer.findMany({
      orderBy: { name: "asc" },
      take: 25,
      include: { branches: { select: { id: true, name: true, code: true }, orderBy: { name: "asc" } } },
    }),
    db.customer.count(),
    db.user.findMany({ select: { id: true, name: true, email: true }, orderBy: { name: "asc" } }),
  ])

  const rows: CustomerRow[] = customers.map((c) => ({
    ...c,
    insdate:          c.insdate?.toISOString() ?? null,
    upddate:          c.upddate?.toISOString() ?? null,
    registrationDate: c.registrationDate?.toISOString() ?? null,
  }))

  return (
    <div className="space-y-4">
      <PageHeader title="Customers" description="Διαχείριση πελατών, υποκαταστημάτων & επαφών" icon={Users2} />
      <CustomersTable initialCustomers={rows} total={total} users={users} />
    </div>
  )
}
