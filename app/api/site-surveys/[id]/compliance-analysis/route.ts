import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import {
  scoreNIS2, scoreISO27001, hasNIS2Answers, hasISO27001Answers, type AnswerMap,
} from "@/lib/compliance-scoring"

type Params = { params: Promise<{ id: string }> }

const SYSTEM = `Είσαι ανώτερος σύμβουλος κανονιστικής συμμόρφωσης και ασφάλειας πληροφοριών με 20+ χρόνια εμπειρία σε NIS2 και ISO/IEC 27001. Γράφε αποκλειστικά σε επίσημα Νέα Ελληνικά, ενεργητική σύνταξη, χωρίς ελληνικοποίηση αγγλικών όρων· τα ακρωνύμια (NIS2, ISO, MFA, BCP, DRP, ISMS, SoA, GDPR) γράφονται ως έχουν. Το κείμενο απευθύνεται στον πελάτη: κατανοητό, περιεκτικό, με πρακτικά βήματα.`

// DeepSeek analysis + explanation of a survey's NIS2 / ISO 27001 compliance posture.
export async function POST(_req: Request, { params }: Params) {
  const { id } = await params
  const surveyId = parseInt(id, 10)
  if (isNaN(surveyId)) return NextResponse.json({ error: "Invalid id" }, { status: 400 })

  const survey = await db.siteSurvey.findUnique({
    where: { id: surveyId },
    include: {
      customer: { select: { name: true } },
      results: { include: { question: { select: { key: true } } } },
    },
  })
  if (!survey) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const answers: AnswerMap = {}
  for (const r of survey.results) answers[r.question.key] = r.answerValue
  const nis2 = hasNIS2Answers(answers) ? scoreNIS2(answers) : null
  const iso = hasISO27001Answers(answers) ? scoreISO27001(answers) : null
  if (!nis2 && !iso)
    return NextResponse.json({ error: "Δεν υπάρχουν απαντήσεις συμμόρφωσης για ανάλυση." }, { status: 400 })

  const conn = await db.connection.findFirst({
    where: { type: "DEEPSEEK", isActive: true },
    select: { credentials: true },
  })
  if (!conn) return NextResponse.json({ error: "No active DeepSeek connection found" }, { status: 503 })
  const apiKey = (conn.credentials as Record<string, string>).apiKey

  const context = [
    `Επιχείρηση: ${survey.customer?.name ?? "—"}`,
    ``,
    nis2 ? `NIS2: ${nis2.pct}% (${nis2.band}) — απαντήθηκαν ${nis2.answered}/${nis2.total} σημεία ελέγχου.` : `NIS2: δεν αξιολογήθηκε.`,
    nis2 && nis2.gaps.length ? `Κενά NIS2: ${nis2.gaps.join(", ")}.` : ``,
    iso ? `ISO 27001: ${iso.pct}% (${iso.band}) — απαντήθηκαν ${iso.answered}/${iso.total} σημεία ελέγχου.` : `ISO 27001: δεν αξιολογήθηκε.`,
    iso && iso.gaps.length ? `Κενά ISO 27001: ${iso.gaps.join(", ")}.` : ``,
  ].filter(Boolean).join("\n")

  const instruction = `Με βάση τα παραπάνω αποτελέσματα συμμόρφωσης:
1) Εξήγησε με απλά λόγια τη συνολική εικόνα συμμόρφωσης της επιχείρησης (2-3 παράγραφοι).
2) Δώσε ΙΕΡΑΡΧΗΜΕΝΟ πλάνο αποκατάστασης για τα κενά — πρώτα τα κρίσιμα (MFA, αντίγραφα ασφαλείας, διαχείριση περιστατικών, έλεγχος πρόσβασης), με συγκεκριμένα βήματα ανά κενό, ξεχωριστά για NIS2 και ISO 27001.
3) Κλείσε με τα 3 άμεσα επόμενα βήματα προτεραιότητας.`

  try {
    const res = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "deepseek-v4-pro",
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `${context}\n\n${instruction}` },
        ],
        max_tokens: 3000,
        temperature: 0.6,
      }),
    })
    if (!res.ok) return NextResponse.json({ error: `DeepSeek: ${await res.text()}` }, { status: 502 })
    const d = (await res.json()) as { choices: { message: { content: string } }[] }
    const analysis = d.choices?.[0]?.message?.content?.trim() ?? ""
    return NextResponse.json({ analysis, nis2: nis2?.pct ?? null, iso: iso?.pct ?? null })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
