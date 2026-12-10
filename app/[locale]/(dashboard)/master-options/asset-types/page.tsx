import { db } from "@/lib/db"
import { PageHeader } from "@/components/admin/page"
import { AssetTypesTable } from "@/components/master-options/asset-types-table"

export const metadata = { title: "Asset Types" }

export default async function AssetTypesPage() {
  const assetTypes = await db.assetType.findMany({ orderBy: { name: "asc" } })

  return (
    <div className="space-y-4 w-full">
      <PageHeader
        title={<>Asset Types</>}
        description={<>{assetTypes.length} type{assetTypes.length !== 1 ? "s" : ""} · hardware & infrastructure categories</>}
      />
      <AssetTypesTable initialAssetTypes={assetTypes} />
    </div>
  )
}
