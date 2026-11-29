export interface SseEvent { event: string, data: string }

export interface SseChannel {
  push(event: SseEvent): void
  close(): void
}

/** h3's event-stream headers without `Connection`, which HTTP/2 forbids. */
const SSE_HEADERS = {
  'content-type': 'text/event-stream',
  'cache-control': 'private, no-cache, no-store, no-transform, must-revalidate, max-age=0',
  'x-accel-buffering': 'no',
}

function formatEvent({ event, data }: SseEvent): string {
  return `event: ${event}\n${data.split('\n').map(line => `data: ${line}`).join('\n')}\n\n`
}

/** `start` runs once and returns the cleanup; cleanup runs exactly once, on abort, cancel or close(). */
export function createSseResponse(signal: AbortSignal, start: (channel: SseChannel) => () => void): Response {
  const encoder = new TextEncoder()
  let closed = false
  let cleanup: (() => void) | undefined = undefined

  const finish = () => {
    if (closed) return false
    closed = true
    signal.removeEventListener('abort', onAbort)
    cleanup?.()
    return true
  }

  let controller!: ReadableStreamDefaultController<Uint8Array>
  const onAbort = () => {
    if (finish()) controller.close()
  }

  const body = new ReadableStream<Uint8Array>({
    start(opened) {
      controller = opened
    },
    cancel() {
      finish()
    },
  })

  const startCleanup = start({
    push(event) {
      if (!closed) controller.enqueue(encoder.encode(formatEvent(event)))
    },
    close: onAbort,
  })

  // close() called inside `start` finished before the cleanup existed.
  if (closed) startCleanup()
  else cleanup = startCleanup

  if (signal.aborted) onAbort()
  else signal.addEventListener('abort', onAbort)

  return new Response(body, { headers: SSE_HEADERS })
}
