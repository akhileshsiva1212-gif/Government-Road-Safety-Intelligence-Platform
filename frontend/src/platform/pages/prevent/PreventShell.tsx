import { lazy, Suspense } from 'react'

// The complete, untouched NexaSecure application. It manages its own internal
// hash routing (#/ → live dashboard, #/lab → Detection Lab), styling and API
// communication. Nothing inside it is modified — GRSIP only mounts it here.
const NexaSecureApp = lazy(() => import('../../../app/App'))

/**
 * Prevent module = the existing NexaSecure AI project, integrated as-is.
 * A slim identification strip ties it into the platform; everything below
 * the strip is the original product, byte-for-byte.
 */
export function PreventShell() {
  return (
    <div className="min-h-[calc(100vh-94px)]">
      <div className="flex items-center gap-3 border-b border-gov-line bg-[#0c1118] px-5 py-2">
        <span className="gov-badge gov-badge-info">Prevent Module</span>
        <span className="text-[12px] text-gov-muted">
          In-vehicle accident prevention — driver monitoring, road perception, crash-risk fusion &amp; SOS
        </span>
        <span className="ml-auto text-[11px] font-medium uppercase tracking-[0.16em] text-gov-faint">
          Powered by NexaSecure AI
        </span>
      </div>
      <Suspense
        fallback={
          <div className="flex h-64 items-center justify-center text-sm text-gov-muted">
            Loading NexaSecure AI…
          </div>
        }
      >
        <NexaSecureApp />
      </Suspense>
    </div>
  )
}
