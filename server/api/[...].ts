import { createApiHandler } from '~~/layers/platform/server/lib/api/handler'
import { router } from '../features/app.router'

export default createApiHandler(router, { title: 'Udda API', version: '0.1.0' })
