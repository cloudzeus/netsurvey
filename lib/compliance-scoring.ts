// Compliance scoring for the NIS2 and ISO/IEC 27001 audit questionnaires.
// Answers come from SurveyResult rows: a map of question `key` → stored string value.
// Each scorable question yields a ratio in [0,1]; the questionnaire score is the
// average across its scorable questions, expressed as a percentage.

export type AnswerMap = Record<string, string | null | undefined>

export interface ComplianceScore {
  framework: "NIS2" | "ISO27001"
  pct: number          // 0–100
  answered: number     // how many scorable questions were answered
  total: number        // total scorable questions
  band: string         // short verdict label (Greek)
  explanation: string  // paragraph explaining the result
  color: string        // hex for the band
  gaps: string[]       // labels of questions that scored zero
}

const isYes = (v: string | null | undefined) =>
  !!v && /^(true|yes|ναι|nai|1|y|on)$/i.test(v.trim())

// MULTI_SELECT answers are stored as a JSON array string or a comma-joined string.
function parseMulti(v: string | null | undefined): string[] {
  if (!v) return []
  const s = v.trim()
  if (s.startsWith("[")) {
    try {
      const arr = JSON.parse(s)
      return Array.isArray(arr) ? arr.map(String) : []
    } catch {
      /* fall through */
    }
  }
  return s.split(",").map((x) => x.trim()).filter(Boolean)
}

// A scorable item: its ratio function plus the human label used in the gaps list.
type Item = { key: string; label: string; score: (v: string | null | undefined) => number }

const yesItem = (key: string, label: string): Item => ({ key, label, score: (v) => (isYes(v) ? 1 : 0) })

function dropdownItem(key: string, label: string, map: Record<string, number>): Item {
  return {
    key,
    label,
    score: (v) => (v && map[v.trim()] !== undefined ? map[v.trim()] : 0),
  }
}

function multiItem(key: string, label: string, good: string[]): Item {
  return {
    key,
    label,
    score: (v) => {
      const sel = parseMulti(v).filter((x) => x.toLowerCase() !== "καμία")
      const hits = sel.filter((x) => good.some((g) => g.toLowerCase() === x.toLowerCase())).length
      return Math.min(1, hits / good.length)
    },
  }
}

const NIS2_ITEMS: Item[] = [
  yesItem("nis2_governance", "Διοικητική ευθύνη για κυβερνοασφάλεια"),
  yesItem("nis2_risk_mgmt", "Πολιτική διαχείρισης κινδύνων"),
  yesItem("nis2_incident", "Διαχείριση & αναφορά περιστατικών (24h/72h)"),
  yesItem("nis2_bcp", "Σχέδιο επιχειρησιακής συνέχειας (BCP/DRP)"),
  yesItem("nis2_backup", "Backups με δοκιμές επαναφοράς"),
  yesItem("nis2_supply_chain", "Ασφάλεια προμηθευτών / τρίτων"),
  yesItem("nis2_mfa", "MFA σε κρίσιμα συστήματα"),
  yesItem("nis2_training", "Εκπαίδευση προσωπικού"),
  yesItem("nis2_access_control", "Έλεγχος πρόσβασης (least privilege)"),
  multiItem("nis2_encryption", "Κρυπτογράφηση δεδομένων", ["At-rest", "In-transit", "Κινητές συσκευές", "Email"]),
  dropdownItem("nis2_vuln_mgmt", "Διαχείριση ευπαθειών & patching", {
    "Αυτοματοποιημένο": 1,
    "Χειροκίνητο περιοδικό": 0.6,
    "Ad-hoc": 0.3,
    "Καμία διαδικασία": 0,
  }),
]

const ISO_ITEMS: Item[] = [
  dropdownItem("iso27001_status", "Κατάσταση πιστοποίησης ISO 27001", {
    "Πιστοποιημένη": 1,
    "Σε εξέλιξη (implementation)": 0.6,
    "Σχεδιασμός": 0.3,
    "Καμία": 0,
  }),
  yesItem("iso27001_isms_scope", "Ορισμένο πεδίο ISMS"),
  yesItem("iso27001_soa", "Δήλωση Εφαρμοσιμότητας (SoA)"),
  yesItem("iso27001_risk_assessment", "Μεθοδολογία εκτίμησης κινδύνων"),
  yesItem("iso27001_a5_policies", "A.5 Πολιτικές ασφάλειας"),
  yesItem("iso27001_a6_people", "A.6 Έλεγχοι ανθρώπινου παράγοντα"),
  yesItem("iso27001_a7_physical", "A.7 Φυσική ασφάλεια"),
  multiItem("iso27001_a8_tech", "A.8 Τεχνολογικοί έλεγχοι", [
    "Logging / monitoring",
    "Anti-malware",
    "Backup",
    "Network segmentation",
    "Κρυπτογράφηση",
    "Change management",
  ]),
  yesItem("iso27001_internal_audit", "Εσωτερικοί έλεγχοι"),
  yesItem("iso27001_mgmt_review", "Ανασκόπηση από τη διοίκηση"),
  yesItem("iso27001_incident_mgmt", "Διαχείριση συμβάντων ασφάλειας"),
]

function band(pct: number): { band: string; color: string; verdict: string } {
  if (pct >= 90) return { band: "Υψηλό επίπεδο συμμόρφωσης", color: "#16a34a", verdict: "Ο οργανισμός καλύπτει σχεδόν όλα τα απαιτούμενα μέτρα." }
  if (pct >= 70) return { band: "Καλή συμμόρφωση", color: "#0ea5e9", verdict: "Καλή βάση· υπάρχουν στοχευμένα σημεία προς βελτίωση." }
  if (pct >= 40) return { band: "Μερική συμμόρφωση", color: "#f59e0b", verdict: "Σημαντικά κενά· απαιτείται σχέδιο ενεργειών." }
  return { band: "Χαμηλή συμμόρφωση", color: "#dc2626", verdict: "Κρίσιμα κενά· απαιτείται άμεση δράση." }
}

function scoreItems(framework: "NIS2" | "ISO27001", items: Item[], answers: AnswerMap): ComplianceScore {
  const answered = items.filter((it) => answers[it.key] != null && answers[it.key] !== "")
  const total = items.length
  const sum = answered.reduce((acc, it) => acc + it.score(answers[it.key]), 0)
  const pct = answered.length > 0 ? Math.round((sum / answered.length) * 100) : 0
  const gaps = answered.filter((it) => it.score(answers[it.key]) === 0).map((it) => it.label)
  const b = band(pct)
  const coverage = answered.length < total
    ? ` Απαντήθηκαν ${answered.length}/${total} σημεία ελέγχου — συμπληρώστε τα υπόλοιπα για πληρέστερη εικόνα.`
    : ""
  const gapLine = gaps.length > 0 ? ` Βασικά κενά: ${gaps.slice(0, 5).join(", ")}${gaps.length > 5 ? "…" : ""}.` : ""
  return {
    framework,
    pct,
    answered: answered.length,
    total,
    band: b.band,
    color: b.color,
    explanation: `${b.verdict}${coverage}${gapLine}`,
    gaps,
  }
}

export function scoreNIS2(answers: AnswerMap): ComplianceScore {
  return scoreItems("NIS2", NIS2_ITEMS, answers)
}

export function scoreISO27001(answers: AnswerMap): ComplianceScore {
  return scoreItems("ISO27001", ISO_ITEMS, answers)
}

// True when an answer map contains at least one answered scorable item for the framework.
export function hasNIS2Answers(answers: AnswerMap): boolean {
  return NIS2_ITEMS.some((it) => answers[it.key] != null && answers[it.key] !== "")
}

export function hasISO27001Answers(answers: AnswerMap): boolean {
  return ISO_ITEMS.some((it) => answers[it.key] != null && answers[it.key] !== "")
}
