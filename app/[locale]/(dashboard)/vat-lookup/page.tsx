import { VatLookupTabs } from "@/components/aeede/vat-lookup-tabs"
import { PageHeader } from "@/components/admin/page"
import { Building2 } from "lucide-react"

export const metadata = { title: "VAT & ΓΕΜΗ Lookup" }

export default function VatLookupPage() {
  return (
    <div className="space-y-4">
      <PageHeader title="Αναζήτηση Επιχειρήσεων" description="AEEDE (στοιχεία ΑΦΜ & ΚΑΔ) και ΓΕΜΗ (μητρώο επιχειρήσεων)" icon={Building2} />
      <VatLookupTabs />
    </div>
  )
}
