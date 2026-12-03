/**
 * File storage for uploads (lab report PDFs, prescription photos, profile pictures).
 *
 * - With CLOUDINARY_* set in .env  -> uploaded to Cloudinary, returns an https://res.cloudinary.com/... URL
 * - Without them (local development) -> saved in server/uploads and served at /uploads/<file>
 */
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { v2 as cloudinary } from 'cloudinary'
import type { Request } from 'express'
import { cloudinaryEnabled, config } from '../config/env.js'
import type { FileRef } from '../shared/types.js'
import { uid } from '../utils/id.js'

export const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads')

if (cloudinaryEnabled) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  })
}

export function storageMode(): 'cloudinary' | 'local' {
  return cloudinaryEnabled ? 'cloudinary' : 'local'
}

function uploadToCloudinary(file: Express.Multer.File): Promise<string> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: config.cloudinary.folder, resource_type: 'auto', use_filename: true, unique_filename: true },
      (error, result) => {
        if (error || !result) reject(error ?? new Error('Cloudinary upload failed'))
        else resolve(result.secure_url)
      },
    )
    stream.end(file.buffer)
  })
}

async function saveLocally(file: Express.Multer.File, req: Request): Promise<string> {
  await mkdir(UPLOAD_DIR, { recursive: true })
  const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || (file.mimetype === 'application/pdf' ? '.pdf' : '.jpg')
  const name = `${uid('f_')}${ext}`
  await writeFile(path.join(UPLOAD_DIR, name), file.buffer)
  const base = config.publicUrl || `${req.protocol}://${req.get('host')}`
  return `${base}/uploads/${name}`
}

export async function storeFile(file: Express.Multer.File, req: Request): Promise<FileRef> {
  let url: string
  try {
    url = cloudinaryEnabled ? await uploadToCloudinary(file) : await saveLocally(file, req)
  } catch (err) {
    console.error('Upload failed:', err)
    throw new Error('The file could not be stored. Check the Cloudinary keys in server/.env.')
  }
  return { url, name: file.originalname, type: file.mimetype || 'application/octet-stream', size: file.size }
}
