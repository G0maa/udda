import { registerSubscribers } from '../events/subscribers'

export default defineNitroPlugin(() => {
  registerSubscribers()
})
