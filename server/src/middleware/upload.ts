/**
 * Multer reads multipart/form-data uploads into memory (max 8 MB).
 * The file is then sent to Cloudinary (or saved to ./uploads) by services/storage.ts.
 */
import multer from 'multer'
import { ApiError } from '../utils/ApiError.js'

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (/^(image\/|application\/pdf)/.test(file.mimetype)) cb(null, true)
    else cb(new ApiError(400, 'Upload an image (JPG, PNG) or a PDF.'))
  },
})

export const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true)
    else cb(new ApiError(400, 'Upload a JPG or PNG photo of the prescription.'))
  },
})
