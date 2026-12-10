import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { auth } from "@/lib/auth"
import { createComplianceVersion } from "@/lib/compliance-snapshot"

type Params = { params: Promise<{ id: string; reqId: string }> }

// Toggle a requirement's completion. Marking a COMPLIANCE requirement complete
// (for the first time) snapshots a scored ComplianceVersion for the survey.
export async function PATCH(req: Request, { params }: Params) {
  const { id, reqId } = await params
  const surveyId = parseInt(id, 10)
  const reqIdNum = parseInt(reqId, 10)
  if (isNaN(surveyId) || isNaN(reqIdNum))
    return NextResponse.json({ error: "Invalid id" }, { status: 400 })

  try {
    const body = await req.json().catch(() => ({})) as { completed?: boolean }
    const completed = body.completed === true

    const [existing] = await db.$queryRaw<{ id: number; section: string; completedAt: Date | null }[]>`
      SELECT id, section, completedAt FROM ClientRequirement WHERE id = ${reqIdNum} AND surveyId = ${surveyId}
    `
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })

    const session = await auth()
    const who = session?.user as { id?: string; email?: string } | undefined
    const actor = who?.id ?? who?.email ?? null
    const wasCompleted = existing.completedAt != null

    if (completed) {
      await db.$executeRaw`
        UPDATE ClientRequirement SET completedAt = NOW(), completedBy = ${actor}, updatedAt = NOW()
        WHERE id = ${reqIdNum}`
    } else {
      await db.$executeRaw`
        UPDATE ClientRequirement SET completedAt = NULL, completedBy = NULL, updatedAt = NOW()
        WHERE id = ${reqIdNum}`
    }

    // Snapshot only on a fresh completion of a COMPLIANCE requirement.
    let version = null
    if (completed && !wasCompleted && existing.section === "COMPLIANCE") {
      version = await createComplianceVersion({ surveyId, requirementId: reqIdNum, createdBy: actor })
    }

    return NextResponse.json({ ok: true, completed, version })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
