import { createApiHandler } from '@udda/platform/server/lib/api/handler'
import { router } from '../router'

export default createApiHandler(router, { title: 'Outside app', version: '0.0.0' })
