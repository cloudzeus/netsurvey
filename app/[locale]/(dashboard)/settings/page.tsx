import { db } from "@/lib/db"
import { SettingsClient } from "@/components/settings/settings-client"
import { PageHeader } from "@/components/admin/page"
import { Settings as SettingsIcon } from "lucide-react"

export const dynamic = "force-dynamic"

export default async function SettingsPage() {
  const company = await db.appSettings.findUnique({ where: { id: "singleton" } })

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <PageHeader title="Ρυθμίσεις" description="Διαχείριση στοιχείων εταιρίας." icon={SettingsIcon} />
      <SettingsClient
        initialCompany={company ?? { id: "singleton", companyName: "", companyLogo: null, address: null, city: null, zip: null, country: null, phone: null, email: null, website: null, taxId: null, taxOffice: null }}
      />
    </div>
  )
}
