/**
 * AI module calls: React -> Express (/api/ai/...) -> Python FastAPI service.
 *
 * If the Python service is offline (Express answers 502/503), OCR falls back to the
 * in-browser engine (Tesseract.js + the same parser), so a demo never gets stuck.
 */
import { isAxiosError } from 'axios'
import { report } from '@/ai/ocrEngine'
import { env } from '@/config/env'
import type { OcrResult, SymptomCheckInput, SymptomCheckResult } from '@/types'
import { http } from './http'

async function serverOcr(file: File, binarise: boolean): Promise<OcrResult> {
  const form = new FormData()
  form.append('file', file)
  form.append('binarise', String(binarise))
  // The server does the work in one step, so show friendly stages while we wait
  const stages: [number, string][] = [
    [0.15, 'Cleaning the image with OpenCV (denoise, contrast, deskew)'],
    [0.45, 'Reading the text with the OCR model'],
    [0.8, 'Matching medicines, doses and timings'],
  ]
  let i = 0
  report({ stage: 'recognizing', progress: 0.05, message: 'Uploading the image to the AI service' })
  const timer = setInterval(() => {
    if (i < stages.length) report({ stage: 'recognizing', progress: stages[i][0], message: stages[i++][1] })
  }, 900)
  try {
    const res = await http.post<OcrResult>('/ai/ocr', form)
    report({ stage: 'done', progress: 1, message: 'Done' })
    return res.data
  } finally {
    clearInterval(timer)
  }
}

export const aiService = {
  checkSymptoms: (input: SymptomCheckInput) => http.post<SymptomCheckResult>('/ai/symptom-check', input).then((r) => r.data),
  history: () => http.get<SymptomCheckResult[]>('/ai/symptom-checks').then((r) => r.data),
  ocr: async (file: File, binarise = false): Promise<OcrResult> => {
    if (env.useMock) {
      const form = new FormData()
      form.append('file', file)
      form.append('binarise', String(binarise))
      return http.post<OcrResult>('/ai/ocr', form).then((r) => r.data)
    }
    try {
      return await serverOcr(file, binarise)
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined
      const aiDown = status === 502 || status === 503 || status === 504
      if (!aiDown) throw err
      // Python AI service offline: run OCR in the browser instead
      const { recognizePrescription } = await import('@/ai/ocrEngine')
      const result = await recognizePrescription(file, { binarise })
      return { ...result, engine: `${result.engine} (browser fallback: AI service offline)` }
    }
  },
}
