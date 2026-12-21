import { registerSubscribers } from '../events/app.subscribers'

export default defineNitroPlugin(() => {
  registerSubscribers()
})
