/**
 * Entry point: connect to MongoDB, attach Socket.IO, start listening.
 *   npm run dev   (development, restarts on save)
 *   npm start     (production, after npm run build)
 */
import { createServer } from 'node:http'
import mongoose from 'mongoose'
import { app } from './app.js'
import { config, cloudinaryEnabled } from './config/env.js'
import { connectDB } from './config/db.js'
import { User } from './models/index.js'
import { aiHealth } from './services/aiClient.js'
import { initSocket } from './socket/index.js'

async function start() {
  await connectDB()

  const userCount = await User.estimatedDocumentCount()
  if (userCount === 0 && process.env.SEED_IF_EMPTY === 'true') {
    // Docker / Render: fill a brand-new database automatically on the first start
    console.log('🌱 Empty database: loading the demo clinic...')
    const { loadDemoData } = await import('./seed/load.js')
    await loadDemoData()
    console.log('✅ Demo data loaded. Log in with admin@mediconnect.demo / Demo@123')
  } else if (userCount === 0) {
    console.warn('\n⚠️  The database is empty. Run "npm run seed" to load the demo clinic and demo logins.\n')
  }

  const httpServer = createServer(app)
  initSocket(httpServer, config.clientUrls)

  httpServer.listen(config.port, async () => {
    const ai = await aiHealth()
    console.log(`\n🏥 MediConnect API running on http://localhost:${config.port}/api`)
    console.log(`   Frontend allowed from: ${config.clientUrls.join(', ')}`)
    console.log(`   File uploads:          ${cloudinaryEnabled ? 'Cloudinary' : 'local ./uploads folder (set CLOUDINARY_* to use Cloudinary)'}`)
    console.log(`   Google sign-in:        ${config.googleClientId ? 'enabled' : 'demo mode (set GOOGLE_CLIENT_ID)'}`)
    console.log(`   AI service:            ${ai.ok ? `connected at ${config.aiServiceUrl}` : `not reachable at ${config.aiServiceUrl} (symptom checker uses the built-in engine)`}`)
    console.log(`   Time zone:             ${config.timezone}\n`)
  })

  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received, shutting down...`)
    httpServer.close()
    await mongoose.disconnect()
    process.exit(0)
  }
  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('SIGTERM', () => void shutdown('SIGTERM'))
}

start().catch(() => {
  console.error('\nThe server did not start. Fix the problem above and run the command again.\n')
  process.exit(1)
})
