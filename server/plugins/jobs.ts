import { jobHandlers } from '../jobs/app.job-handlers'

export default defineNitroPlugin(() => {
  startJobWorkers(jobHandlers)
})
