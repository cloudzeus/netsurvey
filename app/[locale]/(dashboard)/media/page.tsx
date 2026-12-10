import { MediaGallery } from "@/components/media/media-gallery"
import { PageHeader } from "@/components/admin/page"
import { Image as ImageIcon } from "lucide-react"

export const metadata = { title: "Media Library" }

export default function MediaPage() {
  return (
    <div className="flex flex-col h-full" style={{ minHeight: "calc(100vh - 80px)" }}>
      <PageHeader title="Media Library" description="Upload and manage images & videos stored on Bunny CDN" icon={ImageIcon} />
      <div className="flex-1 rounded-lg p-4"
        style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
        <MediaGallery mode="gallery" />
      </div>
    </div>
  )
}
