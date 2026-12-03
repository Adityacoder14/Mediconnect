/**
 * MongoDB connection with Mongoose.
 * MONGO_URI examples:
 *   Local:  mongodb://127.0.0.1:27017/mediconnect
 *   Atlas:  mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/mediconnect?retryWrites=true&w=majority
 */
import mongoose from 'mongoose'
import { config } from './env.js'

mongoose.set('strictQuery', true)

/** Hides the password when printing the connection string */
export function safeUri(uri: string): string {
  return uri.replace(/\/\/([^:/@]+):([^@]+)@/, '//$1:****@')
}

export async function connectDB(uri = config.mongoUri): Promise<typeof mongoose> {
  try {
    const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 })
    console.log(`✅ MongoDB connected: ${conn.connection.host}/${conn.connection.name}`)
    return conn
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error(`\n❌ Could not connect to MongoDB at ${safeUri(uri)}`)
    console.error(`   Reason: ${message}`)
    if (uri.includes('mongodb+srv')) {
      console.error('   Check: 1) username/password in MONGO_URI  2) Atlas > Network Access allows your IP (or 0.0.0.0/0)')
      console.error('          3) special characters in the password are URL-encoded (@ -> %40, # -> %23)')
    } else {
      console.error('   Check that MongoDB is running locally (MongoDB Compass > Connect), or use an Atlas URI in server/.env')
    }
    throw err
  }
}

mongoose.connection.on('disconnected', () => console.warn('⚠️  MongoDB disconnected'))
mongoose.connection.on('reconnected', () => console.log('✅ MongoDB reconnected'))
