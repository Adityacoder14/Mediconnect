/**
 * Turns raw OCR text from a prescription into structured medicine rows:
 *   "1. Tab. Paracetamo1 650mg 1-1-1 x 5 days after food"
 *     -> { name: "Paracetamol", dosage: "650 mg", frequency: "1-1-1 (Thrice daily)", duration: "5 days", ... }
 *
 * The Python AI service (ai-service/app/ocr/parser.py) uses the same rules.
 */
import type { OcrMedicine, OcrResult } from '@/types'
import { MEDICINES } from './medicineList'

const FORM_RE = /\b(tab(?:let)?s?|cap(?:sule)?s?|syp|syr(?:up)?|susp(?:ension)?|inj(?:ection)?|oint(?:ment)?|cream|gel|lotion|drops?|inhaler|sachet|spray|neb)\b\.?/i
const DOSE_RE = /\b(\d+(?:\.\d+)?)\s*(mg|mcg|ug|µg|gm|g|ml|iu|units?|%)(?![a-z])/i
const FREQ_PATTERN_RE = /(?<![\d/])([0-2½](?:\s*[-–—]\s*[0-2½]){2,3})(?![\d/])/
const FREQ_WORD_RE =
  /\b(o\.?d\.?|b\.?d\.?|b\.?i\.?d\.?|t\.?d\.?s\.?|t\.?i\.?d\.?|q\.?i\.?d\.?|h\.?s\.?|sos|stat|once\s+(?:a\s+)?(?:day|daily|week|weekly)|twice\s+(?:a\s+)?(?:day|daily)|thrice\s+(?:a\s+)?(?:day|daily)|three\s+times\s+(?:a\s+)?day|four\s+times\s+(?:a\s+)?day|at\s+(?:bed\s*time|night)|every\s+\d+\s+hours?|weekly|daily)(?![a-z])/i
const DURATION_RE = /(?:x|×|for)?\s*(\d+)\s*(days?|d|weeks?|wks?|w|months?|mths?)(?![a-z])/i
const INSTRUCTION_RE = /\b(after\s+(?:food|meals?)|before\s+(?:food|meals?|breakfast)|empty\s+stomach|with\s+(?:food|milk|water)|at\s+bed\s*time)\b/i
const HEADER_RE = /^(dr\.?\s|reg|regd|phone|ph\b|mob|tel|email|clinic|hospital|address|name|patient|age|sex|date|diagnosis|dx|advice|adv|follow|signature|c\/o|complaints?|weight|bp\b|pulse)/i

const FREQ_WORDS: Record<string, string> = {
  od: 'Once daily', bd: 'Twice daily', bid: 'Twice daily', tds: 'Thrice daily', tid: 'Thrice daily',
  qid: 'Four times daily', hs: 'At bedtime', sos: 'When needed', stat: 'Immediately (one dose)',
}

const PATTERN_WORDS: Record<string, string> = {
  '1-0-0': 'Once daily, morning', '0-1-0': 'Once daily, afternoon', '0-0-1': 'Once daily, night',
  '1-0-1': 'Twice daily', '1-1-0': 'Twice daily', '0-1-1': 'Twice daily', '1-1-1': 'Thrice daily',
  '1-1-1-1': 'Four times daily', '2-0-2': 'Twice daily, 2 at a time',
}

const FORM_NAMES: Record<string, string> = {
  tab: 'Tab', tabs: 'Tab', tablet: 'Tab', tablets: 'Tab', cap: 'Cap', caps: 'Cap', capsule: 'Cap', capsules: 'Cap',
  syp: 'Syrup', syr: 'Syrup', syrup: 'Syrup', susp: 'Suspension', suspension: 'Suspension', inj: 'Inj', injection: 'Inj',
  oint: 'Ointment', ointment: 'Ointment', cream: 'Cream', gel: 'Gel', lotion: 'Lotion', drop: 'Drops', drops: 'Drops',
  inhaler: 'Inhaler', sachet: 'Sachet', spray: 'Spray', neb: 'Nebulisation',
}

// ---------- OCR clean-up for numbers ----------
// Handwritten digits are often misread: 1 as I, l, L, | or /, 0 as O or o, 5 as S or $.
// Letters are only turned into digits where a number must be: x-x-x patterns, doses and durations.
const ONE = 'Il|/!iL'
const ZERO = 'oOD'
const FREQ_CHAR = '[0-2½Il|/!iLoOD]'
const SEP = '\\s*[-–—]\\s*'
const OCR_FREQ_RE = new RegExp(`(?<![\\w/])${FREQ_CHAR}${SEP}${FREQ_CHAR}${SEP}${FREQ_CHAR}(?:${SEP}${FREQ_CHAR})?(?![0-9A-Za-wyz/])`, 'g')
const OCR_DOSE_RE = /\b([0-9SOoIlZ]{1,4}(?:\.[0-9]+)?)\s*(mg|mcg|ml|gm)\b/g
const OCR_DURATION_RE = /(?:(?<=[\d\s])|^)([x×]|for)\s*([0-9SsOoIl$]{1,3})\s*(days?|weeks?|wks?|months?)\b/gi
const TO_DIGIT: Record<string, string> = { S: '5', s: '5', $: '5', O: '0', o: '0', I: '1', l: '1', Z: '2' }
const toDigits = (v: string) => v.replace(/[SsO$oIlZ]/g, (c) => TO_DIGIT[c] ?? c)

/** 'Tab Domperidone 1Omg I-l-/x S days' -> 'Tab Domperidone 10mg 1-1-1 x 5 days' (same rules as the Python service) */
export function cleanOcrLine(line: string): string {
  let out = line.replace(OCR_FREQ_RE, (m) => `${m.replace(/[^\s\-–—]/g, (c) => (ONE.includes(c) ? '1' : ZERO.includes(c) ? '0' : c))} `)
  out = out.replace(OCR_DOSE_RE, (m, num: string, unit: string) => (!/\d/.test(num) && num.length > 3 ? m : `${toDigits(num)}${unit}`))
  out = out.replace(OCR_DURATION_RE, (_m, x: string, n: string, unit: string) => `${x} ${toDigits(n)} ${unit}`)
  return out.replace(/[ \t]{2,}/g, ' ').trim()
}

/** Edit distance between two words (how many letters must change) */
export function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) dp[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
  }
  return dp[a.length][b.length]
}

/** Fixes common OCR letter mix-ups inside words: 0->o, 1->l, 5->s */
function normaliseWord(w: string): string {
  return w.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l').replace(/5/g, 's').replace(/[^a-z+ ]/g, '')
}

/** Finds the closest known medicine; returns null when nothing is close enough */
export function matchMedicine(raw: string): { name: string; similarity: number } | null {
  const cleaned = normaliseWord(raw).trim()
  if (cleaned.length < 3) return null
  let best: { name: string; similarity: number } | null = null
  for (const med of MEDICINES) {
    const target = med.toLowerCase()
    const firstWord = target.split(/[\s(]/)[0]
    const candidates = [target, firstWord]
    for (const t of candidates) {
      const compare = cleaned.length > t.length + 3 ? cleaned.slice(0, t.length) : cleaned
      const sim = 1 - levenshtein(compare, t) / Math.max(compare.length, t.length)
      if (!best || sim > best.similarity) best = { name: med, similarity: sim }
    }
  }
  return best && best.similarity >= 0.72 ? best : null
}

function normaliseFrequency(text: string): string {
  const pattern = text.match(FREQ_PATTERN_RE)
  if (pattern) {
    const key = pattern[1].replace(/\s/g, '').replace(/[–—]/g, '-')
    return PATTERN_WORDS[key] ? `${key} (${PATTERN_WORDS[key]})` : key
  }
  const word = text.match(FREQ_WORD_RE)
  if (word) {
    const key = word[1].toLowerCase().replace(/[.\s]/g, '')
    if (FREQ_WORDS[key]) return FREQ_WORDS[key]
    return word[1].replace(/\s+/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
  }
  return ''
}

function normaliseDuration(text: string): string {
  const m = text.match(DURATION_RE)
  if (!m) return ''
  const n = Number(m[1])
  const unit = m[2].toLowerCase()
  if (unit.startsWith('w')) return `${n} week${n > 1 ? 's' : ''}`
  if (unit.startsWith('m')) return `${n} month${n > 1 ? 's' : ''}`
  return `${n} day${n > 1 ? 's' : ''}`
}

function parseMedicineLine(line: string): OcrMedicine | null {
  const raw = line.trim()
  const text = raw.replace(/^\s*(?:\d+\s*[.)]|[-•*>])\s*/, '').replace(/\s+/g, ' ')
  const form = text.match(FORM_RE)
  const dose = text.match(DOSE_RE)
  const freq = normaliseFrequency(text)
  const duration = normaliseDuration(text.replace(DOSE_RE, ' '))
  const instruction = text.match(INSTRUCTION_RE)

  // The name sits between the form ("Tab.") and the first number / frequency word
  let nameStart = 0
  if (form && (form.index ?? 0) < 6) nameStart = (form.index ?? 0) + form[0].length
  const stops = [dose?.index, text.search(FREQ_PATTERN_RE), text.search(FREQ_WORD_RE), text.search(/\b(x|for)\s*\d/i)]
    .filter((i): i is number => typeof i === 'number' && i > nameStart)
  const nameEnd = stops.length ? Math.min(...stops) : text.length
  let name = text.slice(nameStart, nameEnd).replace(/[^A-Za-z0-9+\-\s]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!name || name.length < 3) return null

  const match = matchMedicine(name)
  const looksLikeMedicine = Boolean(form) || Boolean(match) || (Boolean(dose) && Boolean(freq || duration))
  if (!looksLikeMedicine) return null

  if (match) name = match.name
  else name = name.replace(/\b\w/g, (c) => c.toUpperCase())

  const formName = form ? FORM_NAMES[form[1].toLowerCase()] ?? '' : ''
  let confidence = 0.35
  if (match) confidence += 0.3 * match.similarity
  if (dose) confidence += 0.13
  if (freq) confidence += 0.12
  if (duration) confidence += 0.1

  return {
    name: formName && !/(drops|spray|inhaler|lotion)/i.test(name) ? `${formName} ${name}` : name,
    dosage: dose ? `${dose[1]} ${dose[2].toLowerCase().replace('gm', 'g')}` : '',
    frequency: freq,
    duration,
    instructions: instruction ? instruction[1].replace(/^\w/, (c) => c.toUpperCase()) : '',
    confidence: Math.min(0.99, Number(confidence.toFixed(2))),
    raw,
  }
}

export function parsePrescription(text: string): Pick<OcrResult, 'medicines' | 'detected'> {
  const lines = text
    .split(/\r?\n/)
    .map((l) => cleanOcrLine(l.trim()))
    .filter((l) => l.length > 1)

  const medicines: OcrMedicine[] = []
  let inRx = false
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i]
    if (/^r\s*[x/]\b|^℞/i.test(line)) {
      inRx = true
      line = line.replace(/^r\s*[x/]\s*[:.]?/i, '').trim()
      if (!line) continue
    }
    if (HEADER_RE.test(line) && !FORM_RE.test(line)) continue

    // A medicine written across two lines: join the next line if it only holds timing
    const next = lines[i + 1]
    if (next && !FORM_RE.test(next) && !matchMedicine(next.split(' ')[0] ?? '') && (FREQ_PATTERN_RE.test(next) || DURATION_RE.test(next)) && !FREQ_PATTERN_RE.test(line)) {
      line = `${line} ${next}`
      i++
    }
    const med = parseMedicineLine(line)
    if (med && (inRx || med.confidence >= 0.5)) medicines.push(med)
  }

  const cleaned = lines.join('\n')
  const find = (re: RegExp) => cleaned.match(re)?.[1]?.trim()
  return {
    medicines,
    detected: {
      patientName: find(/(?:patient(?:'s)?\s*name|name)\s*[:\-]\s*([A-Za-z][A-Za-z .]{2,40}?)(?:\s{2,}|\s+age|\s+date|$)/im),
      date: find(/(?:date|dt)\s*[:\-]?\s*(\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4})/i),
      diagnosis: find(/(?:diagnosis|dx|impression)\s*[:\-]\s*(.+)/i),
      doctorName: find(/\b([Dd]r[.:]?\s*[A-Z][A-Za-z.]+(?:[ \t]+[A-Z][A-Za-z.]+){0,2})/)?.replace(/^[Dd]r[.:]?\s*/, 'Dr. '),
      advice: find(/(?:advice|adv)\s*[:\-]\s*(.+)/i),
    },
  }
}
