/**
 * Talks to the Python FastAPI AI service (ai-service/).
 *   React  ->  Express /api/ai/*  ->  FastAPI /predict, /ocr
 * The browser never calls the AI service directly, so only logged-in users can use it.
 */
import { config } from '../config/env.js'
import type { OcrResult, SymptomCheckInput, SymptomCheckResult } from '../shared/types.js'

export class AiServiceError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function call<T>(path: string, init: RequestInit, timeoutMs: number): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${config.aiServiceUrl}${path}`, { ...init, signal: AbortSignal.timeout(timeoutMs) })
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'TimeoutError'
    throw new AiServiceError(503, timedOut ? 'The AI service took too long to answer.' : `The AI service is not reachable at ${config.aiServiceUrl}.`)
  }
  const body = (await res.json().catch(() => ({}))) as { detail?: string; message?: string }
  if (!res.ok) throw new AiServiceError(res.status >= 500 ? 502 : 400, body.detail || body.message || 'The AI service returned an error.')
  return body as T
}

export function aiPredict(input: SymptomCheckInput): Promise<Omit<SymptomCheckResult, 'id' | 'createdAt' | 'patientId'>> {
  return call('/predict', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }, 15_000)
}

export function aiOcr(file: { buffer: Buffer; originalname: string; mimetype: string }, binarise: boolean): Promise<OcrResult> {
  const form = new FormData()
  form.append('file', new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }), file.originalname)
  form.append('binarise', String(binarise))
  // The first OCR call loads the EasyOCR model, which can take a while
  return call('/ocr', { method: 'POST', body: form }, 120_000)
}

export async function aiHealth(): Promise<{ ok: boolean; ocrEngine?: string; symptomModel?: string; accuracy?: number }> {
  try {
    const res = await fetch(`${config.aiServiceUrl}/health`, { signal: AbortSignal.timeout(3000) })
    if (!res.ok) return { ok: false }
    const body = (await res.json()) as { ocr_engine?: string; symptom_model?: string; model_metrics?: { top1Accuracy?: number } }
    return { ok: true, ocrEngine: body.ocr_engine, symptomModel: body.symptom_model, accuracy: body.model_metrics?.top1Accuracy }
  } catch {
    return { ok: false }
  }
}
