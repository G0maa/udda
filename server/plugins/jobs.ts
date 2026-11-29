import { jobHandlers } from '../jobs/handlers'

export default defineNitroPlugin(() => {
  startJobWorkers(jobHandlers)
})
