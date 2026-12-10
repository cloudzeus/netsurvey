// Creates a scored ComplianceVersion snapshot for a survey from its current answers.
// Reuses the NIS2/ISO27001 scoring engine; returns null when there is nothing to score.
import { db } from "@/lib/db"
import {
  scoreNIS2, scoreISO27001, hasNIS2Answers, hasISO27001Answers, type AnswerMap,
} from "@/lib/compliance-scoring"

export async function createComplianceVersion(opts: {
  surveyId: number
  requirementId?: number | null
  createdBy?: string | null
  note?: string | null
}) {
  const { surveyId, requirementId = null, createdBy = null, note = null } = opts

  const results = await db.surveyResult.findMany({
    where: { surveyId },
    include: { question: { select: { key: true } } },
  })
  const answers: AnswerMap = {}
  for (const r of results) answers[r.question.key] = r.answerValue

  if (!hasNIS2Answers(answers) && !hasISO27001Answers(answers)) return null

  const nis2 = scoreNIS2(answers)
  const iso = scoreISO27001(answers)

  const last = await db.complianceVersion.findFirst({
    where: { surveyId }, orderBy: { version: "desc" }, select: { version: true },
  })
  const version = (last?.version ?? 0) + 1

  return db.complianceVersion.create({
    data: {
      surveyId, version,
      nis2Score: nis2.pct, isoScore: iso.pct,
      nis2Band: nis2.band, isoBand: iso.band,
      gaps: [...nis2.gaps, ...iso.gaps],
      requirementId, note, createdBy,
    },
  })
}
