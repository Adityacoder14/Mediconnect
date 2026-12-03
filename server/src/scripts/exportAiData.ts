/**
 * npm run export:ai-data
 * Copies the symptom checker knowledge base (89 symptoms, 43 conditions) to the Python AI service,
 * so both engines always use exactly the same medical data. Run it after editing symptomData.ts.
 */
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { CONDITIONS, RED_FLAGS, SYMPTOM_CATEGORIES, SYMPTOMS } from '../ai-fallback/symptomData.js'

const target = path.resolve(process.cwd(), '../ai-service/app/data/symptoms.json')
writeFileSync(target, JSON.stringify({ categories: SYMPTOM_CATEGORIES, symptoms: SYMPTOMS, conditions: CONDITIONS, redFlags: RED_FLAGS }, null, 1))
console.log(`✅ Wrote ${SYMPTOMS.length} symptoms and ${CONDITIONS.length} conditions to ${target}`)
