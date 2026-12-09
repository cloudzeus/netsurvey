import type { Metadata } from "next"

export const metadata: Metadata = {
  title: { default: "NetSurvey", template: "%s · NetSurvey" },
  description: "Πλατφόρμα site-survey & CRM για εταιρίες δικτύων, εγκαταστάσεων & ασφάλειας",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children
}
