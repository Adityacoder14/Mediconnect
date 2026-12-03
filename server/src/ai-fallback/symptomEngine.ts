/**
 * AI Symptom Checker engine: server-side fallback.
 *
 * The main engine is the Python FastAPI service (ai-service/app/symptoms/), which
 * adds a scikit-learn model on top of these same rules. If that service is not
 * running, the Express server answers with this TypeScript copy so the feature
 * keeps working.
 *
 * How it works:
 *  1. Read symptoms from the chips the user picked and from free text.
 *  2. Score every condition by how well the symptoms match it
 *     (coverage = how much of the condition is present,
 *      precision = how much of the patient's picture it explains).
 *  3. Adjust for age, gender and how long symptoms have lasted.
 *  4. Turn scores into probabilities and work out a risk level, with
 *     hard rules for red-flag symptoms (chest pain, stroke signs, ...).
 *
 */
import type { ConditionMatch, RiskLevel, SymptomCheckInput, SymptomCheckResult } from '../shared/types.js'
import { uid } from '../utils/id.js'
import { CONDITIONS, RED_FLAGS, SYMPTOMS, SYMPTOM_BY_ID, type ConditionDef, type Urgency } from './symptomData.js'

export const ENGINE_NAME = 'MediConnect Symptom Engine v1 (weighted knowledge model)'

const URGENCY_SCORE: Record<Urgency, number> = {
  self_care: 15,
  see_doctor: 38,
  urgent: 62,
  emergency: 88,
}

const NEGATIONS = ['no', 'not', 'without', 'never', "don't", 'dont', 'denies']

/** Finds symptom ids mentioned in free text, ignoring negated ones ("no fever"). */
export function extractSymptoms(text: string): string[] {
  const lower = ` ${text.toLowerCase().replace(/[^a-z0-9'\s]/g, ' ').replace(/\s+/g, ' ')} `
  const found = new Set<string>()
  for (const symptom of SYMPTOMS) {
    for (const phrase of symptom.synonyms) {
      const idx = lower.indexOf(` ${phrase} `)
      if (idx === -1) continue
      const before = lower.slice(Math.max(0, idx - 20), idx).trim().split(' ').slice(-3)
      if (before.some((w) => NEGATIONS.includes(w))) continue
      found.add(symptom.id)
      break
    }
  }
  // "dry cough" / "cough with phlegm" also count as a cough
  if (found.has('dry_cough') || found.has('wet_cough')) found.delete('cough')
  return [...found]
}

function scoreCondition(cond: ConditionDef, selected: Set<string>, input: SymptomCheckInput) {
  const weights = cond.symptoms
  const total = Object.values(weights).reduce((a, b) => a + b, 0)
  let matchedWeight = 0
  const matched: string[] = []
  for (const s of selected) {
    if (weights[s]) {
      matchedWeight += weights[s]
      matched.push(s)
      continue
    }
    // A dry or wet cough partly matches a condition that lists plain "cough", and the other way round
    let related = ''
    if (s === 'dry_cough' || s === 'wet_cough') related = 'cough'
    else if (s === 'cough') related = weights.dry_cough ? 'dry_cough' : weights.wet_cough ? 'wet_cough' : ''
    if (related && weights[related]) {
      matchedWeight += weights[related] * 0.6
      matched.push(s)
    }
  }
  if (matchedWeight === 0) return null
  const coverage = matchedWeight / total
  const precision = matched.length / selected.size
  let score = 0.6 * coverage + 0.4 * precision

  if (cond.gender && cond.gender !== input.gender) score *= 0.05
  if (cond.course === 'acute' && input.durationDays > 21) score *= 0.75
  if (cond.course === 'chronic' && input.durationDays <= 3) score *= 0.85
  if (cond.id === 'tuberculosis' && input.durationDays >= 14) score *= 1.25
  if (cond.id === 'typhoid' && input.durationDays >= 5) score *= 1.15
  if ((cond.id === 'osteoarthritis' || cond.id === 'hypertension') && input.age >= 45) score *= 1.15
  if (cond.id === 'acne' && input.age > 35) score *= 0.8

  return { score, matched }
}

export function analyzeSymptoms(input: SymptomCheckInput, patientId?: string): SymptomCheckResult {
  const detected = input.text ? extractSymptoms(input.text) : []
  const selected = new Set<string>([...input.symptoms, ...detected])

  if (selected.size === 0) {
    throw new Error('Add at least one symptom so the checker can analyse it.')
  }

  // 1-2. Score all conditions
  const scored = CONDITIONS.map((c) => ({ c, r: scoreCondition(c, selected, input) }))
    .filter((x): x is { c: ConditionDef; r: { score: number; matched: string[] } } => x.r !== null)
    .sort((a, b) => b.r.score - a.r.score)
    .slice(0, 5)

  // 3. Scores -> probabilities (sharpened so the best match stands out)
  const powered = scored.map((x) => Math.pow(x.r.score, 2.2))
  const sum = powered.reduce((a, b) => a + b, 0) || 1
  const topScore = scored[0]?.r.score ?? 0
  const confidence = Math.min(1, 0.45 + topScore * 0.75) // weak matches give smaller probabilities

  const conditions: ConditionMatch[] = scored.map((x, i) => ({
    id: x.c.id,
    name: x.c.name,
    probability: Math.max(1, Math.round((powered[i] / sum) * 100 * confidence)),
    description: x.c.description,
    specialist: x.c.specialist,
    departmentId: x.c.departmentId,
    urgency: x.c.urgency,
    precautions: x.c.precautions,
    matchedSymptoms: x.r.matched.map((id) => SYMPTOM_BY_ID[id]?.label ?? id),
  }))

  // 4. Risk score
  let risk = conditions.reduce((acc, c) => acc + (c.probability / 100) * URGENCY_SCORE[c.urgency], 0)
  risk = Math.max(risk, conditions[0] ? URGENCY_SCORE[conditions[0].urgency] * 0.7 : 10)
  if (input.severity === 'moderate') risk += 8
  if (input.severity === 'severe') risk += 18
  if (input.durationDays > 7) risk += 4
  if (input.durationDays > 21) risk += 6
  if (input.age < 5 || input.age > 65) risk += 8

  const redFlags = [...selected].filter((s) => RED_FLAGS[s]).map((s) => RED_FLAGS[s])
  risk += redFlags.length * 12

  const has = (id: string) => selected.has(id)
  const cardiac = has('chest_pain') && (has('arm_jaw_pain') || has('sweating') || has('breathlessness'))
  const strokeSigns = has('one_sided_weakness') || has('slurred_speech')
  const collapse = has('seizures') || has('fainting') || (has('confusion') && has('fever'))
  if (cardiac || strokeSigns || collapse) risk = Math.max(risk, 92)
  if (has('coughing_blood') || has('blood_in_stool') || (has('right_lower_pain') && (has('vomiting') || has('fever')))) {
    risk = Math.max(risk, 72)
  }
  if (input.severity === 'severe' && has('breathlessness')) risk = Math.max(risk, 85)

  const riskScore = Math.min(100, Math.round(risk))
  const riskLevel: RiskLevel = riskScore >= 82 ? 'emergency' : riskScore >= 55 ? 'high' : riskScore >= 30 ? 'moderate' : 'low'

  // Who to see
  const top = conditions[0]
  let recommendedSpecialist = top?.specialist ?? 'General Physician'
  let recommendedDepartmentId = top?.departmentId ?? 'dep_gen'
  if (input.age < 14 && riskLevel !== 'emergency') {
    recommendedSpecialist = 'Pediatrician'
    recommendedDepartmentId = 'dep_ped'
  }
  if (riskLevel === 'emergency') {
    recommendedSpecialist = 'Emergency care'
  }

  const advice: string[] = []
  if (riskLevel === 'emergency') {
    advice.push('Call 108 for an ambulance or go to the nearest emergency room now.')
  } else if (riskLevel === 'high') {
    advice.push(`See a ${recommendedSpecialist.toLowerCase()} today.`)
  } else if (riskLevel === 'moderate') {
    advice.push(`Book a visit with a ${recommendedSpecialist.toLowerCase()} in the next 1 to 2 days.`)
  } else {
    advice.push('Home care is usually enough. Book a visit if it lasts or gets worse.')
  }
  if (topScore < 0.4) advice.push('The match is weak. Add more symptoms for a more reliable result.')
  if (redFlags.length) advice.push(`Warning signs noticed: ${redFlags.join(', ')}.`)

  return {
    id: uid('sc_'),
    createdAt: new Date().toISOString(),
    patientId,
    input: { ...input, symptoms: [...selected] },
    detectedSymptoms: detected,
    conditions,
    riskLevel,
    riskScore,
    redFlags,
    recommendedSpecialist,
    recommendedDepartmentId: riskLevel === 'emergency' ? top?.departmentId : recommendedDepartmentId,
    advice,
    disclaimer:
      'This is an AI-based educational tool, not a medical diagnosis. Always consult a qualified doctor. In an emergency, call 108.',
    engine: ENGINE_NAME,
  }
}
