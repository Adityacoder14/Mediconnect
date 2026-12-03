/**
 * npm run seed
 * Fills MongoDB with the demo clinic: 5 demo logins, 8 doctors, 30 patients and 4 months of history.
 * WARNING: it deletes the existing MediConnect data in that database first.
 */
import mongoose from 'mongoose'
import { config } from '../config/env.js'
import { connectDB, safeUri } from '../config/db.js'
import { DEMO_PASSWORD, loadDemoData } from './load.js'

async function main() {
  console.log(`\n🌱 Seeding ${safeUri(config.mongoUri)}`)
  await connectDB()
  const started = Date.now()
  await loadDemoData((m) => console.log(m))
  console.log(`\n✅ Demo data loaded in ${((Date.now() - started) / 1000).toFixed(1)} s`)
  console.log(`\n   Log in with any of these (password ${DEMO_PASSWORD}):`)
  for (const role of ['patient', 'doctor', 'reception', 'lab', 'admin']) console.log(`     ${role}@mediconnect.demo`)
  console.log('')
}

main()
  .catch((err) => {
    console.error('\n❌ Seeding failed:', err instanceof Error ? err.message : err)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())
