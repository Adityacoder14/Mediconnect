/**
 * npm run check:db
 * Tests the MONGO_URI in server/.env and prints what is in the database.
 */
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'

async function main() {
  await connectDB()
  const db = mongoose.connection.db!
  const collections = await db.listCollections().toArray()
  if (!collections.length) {
    console.log('\nThe database is empty. Run "npm run seed" next.\n')
    return
  }
  console.log('\nCollections:')
  for (const c of collections.sort((a, b) => a.name.localeCompare(b.name))) {
    console.log(`  ${c.name.padEnd(18)} ${await db.collection(c.name).estimatedDocumentCount()} documents`)
  }
  console.log('\n✅ Connection works.\n')
}

main()
  .catch(() => (process.exitCode = 1))
  .finally(() => mongoose.disconnect())
