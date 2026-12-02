import './fonteditor-core/index.d'
import './fontkit/index.d'
import './theme/index.d'
import './workers/index.d'

// Debug globals exposed by AutoPackerWorkerPool
declare global {
  interface Window {
    getWorkerPoolStatus?: () => Record<string, unknown>
    resetWorkerPool?: () => void
    autoPackerWorkerPool?: import('../src/utils/AutoPackerWorkerPool').default
    Sentry?: {
      captureException: (
        error: unknown,
        context?: Record<string, unknown>,
      ) => void
    }
  }
}
