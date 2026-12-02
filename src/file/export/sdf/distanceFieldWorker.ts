/**
 * Main-thread client for the distance field Web Worker.
 *
 * SDF/MSDF generation is CPU-heavy (EDT per glyph, msdfgen WASM per glyph)
 * and would freeze the UI for large glyph sets, so pages are transferred
 * to a dedicated worker as ImageBitmaps and the results transferred back.
 * Using ImageBitmaps (rather than ImageData) also moves reading the large
 * atlas pages' GPU pixels back to the CPU off the main thread.
 *
 * Aborting a job terminates the worker so a superseded pack stops
 * consuming CPU immediately; the next job spawns a fresh worker.
 */
import DistanceFieldWorker from 'src/workers/DistanceField.worker?worker'

import type {
  MsdfGlyphData,
  MsdfProcessConfig,
  SdfGlyphRect,
  SdfProcessConfig,
} from './atlasProcessor'

export type DistanceFieldJob =
  | {
      kind: 'edt'
      glyphs: SdfGlyphRect[]
      padding: number
      config: SdfProcessConfig
    }
  | {
      kind: 'wasm'
      glyphs: MsdfGlyphData[]
      padding: number
      config: MsdfProcessConfig
    }

export interface DistanceFieldRequest {
  id: number
  pages: ImageBitmap[]
  job: DistanceFieldJob
}

export type DistanceFieldResponse =
  | { id: number; pages: ImageBitmap[] }
  | { id: number; error: string }

interface PendingJob {
  resolve: (pages: ImageBitmap[]) => void
  reject: (reason: unknown) => void
}

let worker: Worker | null = null
let nextJobId = 0
const pendingJobs = new Map<number, PendingJob>()

function resetWorker(reason: unknown): void {
  worker?.terminate()
  worker = null
  pendingJobs.forEach((job) => job.reject(reason))
  pendingJobs.clear()
}

function getWorker(): Worker {
  if (worker) return worker

  const w = new DistanceFieldWorker()
  w.onmessage = (e: MessageEvent<DistanceFieldResponse>) => {
    const { data } = e
    const job = pendingJobs.get(data.id)
    if (!job) return
    pendingJobs.delete(data.id)
    if ('error' in data) {
      job.reject(new Error(data.error))
    } else {
      job.resolve(data.pages)
    }
  }
  w.onerror = (e) => {
    resetWorker(new Error(e.message || 'Distance field worker failed'))
  }
  worker = w
  return w
}

/**
 * Generate distance field pages in the worker.
 *
 * `pages` are transferred (detached) — callers must not reuse them.
 * Callers own the returned bitmaps and should close() them after use.
 * Rejects with an AbortError DOMException when `signal` aborts.
 */
export function runDistanceFieldJob(
  pages: ImageBitmap[],
  job: DistanceFieldJob,
  signal?: AbortSignal,
): Promise<ImageBitmap[]> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }

    const id = ++nextJobId
    const onAbort = () => {
      resetWorker(new DOMException('Aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })

    pendingJobs.set(id, {
      resolve: (result) => {
        signal?.removeEventListener('abort', onAbort)
        resolve(result)
      },
      reject: (reason) => {
        signal?.removeEventListener('abort', onAbort)
        reject(reason)
      },
    })

    const request: DistanceFieldRequest = { id, pages, job }
    getWorker().postMessage(request, pages)
  })
}
