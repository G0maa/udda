export interface SseEvent {
  event: string
  data: string
}

/** Minimal SSE parser for tests: yields events from a fetch Response body. */
export async function* readSse(response: Response): AsyncGenerator<SseEvent> {
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()

    if (done) {
      return
    }

    buffer += value
    let end = buffer.indexOf('\n\n')

    while (end !== -1) {
      const block = buffer.slice(0, end)
      buffer = buffer.slice(end + 2)
      let event = 'message'
      const data: string[] = []

      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) {
          event = line.slice('event:'.length).trim()
        }
        else if (line.startsWith('data:')) {
          data.push(line.slice('data:'.length).trimStart())
        }
      }

      yield { event, data: data.join('\n') }
      end = buffer.indexOf('\n\n')
    }
  }
}

/** Reads until an event matches. Uses next() (not for-await) so the generator stays open for later calls. */
export async function nextEvent(events: AsyncGenerator<SseEvent>, predicate: (event: SseEvent) => boolean, timeoutMs = 10_000): Promise<SseEvent> {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('Timed out waiting for an SSE event')), timeoutMs)
  })
  const search = (async () => {
    while (true) {
      const { value, done } = await events.next()

      if (done) {
        throw new Error('SSE stream ended')
      }

      if (predicate(value)) {
        return value
      }
    }
  })()

  try {
    return await Promise.race([search, timeout])
  }
  finally {
    clearTimeout(timer)
  }
}
