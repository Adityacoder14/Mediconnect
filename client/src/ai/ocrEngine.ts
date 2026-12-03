/**
 * AI Prescription OCR (Phase 1: runs in the browser).
 *
 * Used in mock mode, and as a fallback when the Python AI service is offline.
 * Pipeline (the Python service does the same with OpenCV + PaddleOCR/EasyOCR):
 *   1. Pre-process the photo: resize, greyscale, stretch contrast (and optional binarise)
 *   2. Read the text with Tesseract.js (an LSTM neural network OCR engine)
 *   3. Parse the text into medicine name, dosage, frequency and duration
 */
import type { OcrResult } from '@/types'
import { parsePrescription } from './prescriptionParser'

export interface OcrProgress {
  stage: 'preprocessing' | 'loading' | 'recognizing' | 'parsing' | 'done'
  progress: number // 0..1
  message: string
}

type ProgressListener = (p: OcrProgress) => void
const listeners = new Set<ProgressListener>()

/** Lets the OCR page show a live progress bar */
export function onOcrProgress(listener: ProgressListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Also used by ai.service.ts to show progress while the server runs OCR */
export function report(p: OcrProgress) {
  listeners.forEach((l) => l(p))
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not read the image. Use a JPG or PNG file.'))
    img.src = src
  })
}

/** Step 1: image clean-up on a <canvas>. Returns a PNG data URL. */
export async function preprocessImage(source: Blob | string, binarise = false): Promise<string> {
  const url = typeof source === 'string' ? source : URL.createObjectURL(source)
  const img = await loadImage(url)
  if (typeof source !== 'string') URL.revokeObjectURL(url)

  // OCR works best when text is reasonably large: aim for 1400-2000 px wide
  const scale = Math.min(2, Math.max(0.5, 1600 / img.width))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return typeof source === 'string' ? source : URL.createObjectURL(source)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const px = image.data
  const grey = new Uint8ClampedArray(px.length / 4)
  const histogram = new Array<number>(256).fill(0)
  for (let i = 0, j = 0; i < px.length; i += 4, j++) {
    const g = Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2])
    grey[j] = g
    histogram[g]++
  }

  // Contrast stretch between the 2nd and 98th percentile of brightness
  const total = grey.length
  let acc = 0
  let low = 0
  let high = 255
  for (let v = 0; v < 256; v++) {
    acc += histogram[v]
    if (acc <= total * 0.02) low = v
    if (acc <= total * 0.98) high = v
  }
  const range = Math.max(1, high - low)

  // Otsu's method picks the best black/white threshold automatically
  let threshold = 128
  if (binarise) {
    let sum = 0
    for (let v = 0; v < 256; v++) sum += v * histogram[v]
    let sumB = 0
    let wB = 0
    let maxVar = 0
    for (let v = 0; v < 256; v++) {
      wB += histogram[v]
      if (!wB) continue
      const wF = total - wB
      if (!wF) break
      sumB += v * histogram[v]
      const mB = sumB / wB
      const mF = (sum - sumB) / wF
      const between = wB * wF * (mB - mF) * (mB - mF)
      if (between > maxVar) {
        maxVar = between
        threshold = v
      }
    }
  }

  for (let i = 0, j = 0; i < px.length; i += 4, j++) {
    let v = ((grey[j] - low) * 255) / range
    if (binarise) v = grey[j] > threshold ? 255 : 0
    px[i] = px[i + 1] = px[i + 2] = Math.max(0, Math.min(255, v))
  }
  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL('image/png')
}

type TesseractWorker = Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>>
let workerPromise: Promise<TesseractWorker> | null = null

async function getWorker(): Promise<TesseractWorker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      // Loaded only when needed so the main app stays small
      const mod = await import('tesseract.js')
      const createWorker = mod.createWorker ?? (mod as unknown as { default: typeof mod }).default.createWorker
      const worker = await createWorker('eng', 1, {
        logger: (m: { status: string; progress: number }) => {
          if (m.status === 'recognizing text') {
            report({ stage: 'recognizing', progress: m.progress, message: 'Reading the text' })
          } else {
            report({ stage: 'loading', progress: m.progress, message: m.status.replace(/^\w/, (c) => c.toUpperCase()) })
          }
        },
      })
      await worker.setParameters({ preserve_interword_spaces: '1' })
      return worker
    })().catch((err) => {
      workerPromise = null
      throw err
    })
  }
  return workerPromise
}

export async function recognizePrescription(image: Blob | string, options: { binarise?: boolean } = {}): Promise<OcrResult> {
  const started = performance.now()
  report({ stage: 'preprocessing', progress: 0.1, message: 'Cleaning up the image' })
  const cleaned = await preprocessImage(image, options.binarise)

  report({ stage: 'loading', progress: 0, message: 'Loading the OCR model' })
  let worker: TesseractWorker
  try {
    worker = await getWorker()
  } catch {
    throw new Error('The OCR model could not be downloaded. Check your internet connection and try again.')
  }
  const { data } = await worker.recognize(cleaned)

  report({ stage: 'parsing', progress: 0.95, message: 'Finding medicines, dosage and duration' })
  const parsed = parsePrescription(data.text)
  report({ stage: 'done', progress: 1, message: 'Done' })

  return {
    text: data.text,
    confidence: Number(((data.confidence ?? 0) / 100).toFixed(2)),
    medicines: parsed.medicines,
    detected: parsed.detected,
    engine: 'Tesseract.js LSTM OCR + MediConnect prescription parser',
    durationMs: Math.round(performance.now() - started),
  }
}
