import { NextResponse } from "next/server"
import { db } from "@/lib/db"

type Params = { params: Promise<{ id: string }> }

// Scored ISO 27001 / NIS2 compliance version history for a survey, oldest first.
export async function GET(_req: Request, { params }: Params) {
  const { id } = await params
  const surveyId = parseInt(id, 10)
  if (isNaN(surveyId)) return NextResponse.json({ error: "Invalid id" }, { status: 400 })

  try {
    const versions = await db.complianceVersion.findMany({
      where: { surveyId },
      orderBy: { version: "asc" },
      include: { requirement: { select: { id: true, title: true, section: true } } },
    })
    return NextResponse.json(versions)
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
