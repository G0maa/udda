import { defineEventHandler } from 'nuxt/server'
import { createSseResponse } from '../lib/realtime/sse'
import { useRealtimeTopics } from '../lib/realtime/topics'

const HEARTBEAT_MS = 25_000

/** SSE endpoint. Cookie sessions only: EventSource cannot send Authorization headers. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const topics = new Set(useRealtimeTopics()(user))

  return createSseResponse(event.req.signal, (channel) => {
    channel.push({ event: 'ready', data: JSON.stringify({ topics: [...topics] }) })

    const heartbeat = setInterval(() => {
      channel.push({ event: 'ping', data: '' })
    }, HEARTBEAT_MS)

    const remove = useRealtimeHub().add({
      topics,
      send: (message) => {
        channel.push({ event: 'message', data: JSON.stringify(message) })
      },
      resync: () => {
        channel.push({ event: 'resync', data: '' })
      },
      close: () => {
        channel.close()
      },
    })

    return () => {
      clearInterval(heartbeat)
      remove()
    }
  })
})
