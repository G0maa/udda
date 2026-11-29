import { topicsFor } from '#shared/realtime/topics'
import { addRealtimeTopics } from '~~/layers/platform/server/lib/realtime/topics'

export default defineNitroPlugin(() => {
  addRealtimeTopics(topicsFor)
})
