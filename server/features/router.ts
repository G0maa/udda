import { notificationRouter } from '@udda/notifications/server/router'
import { contactRouter } from './contacts/contact.router'
import { exportRouter } from './exports/export.router'
import { fileRouter } from './files/file.router'
import { authed } from './implementer'
import { getMe } from './me/me.router'

export const router = authed.router({
  me: {
    get: authed.me.get.handler(({ context }) => getMe(context.user)),
  },
  contacts: contactRouter,
  files: fileRouter,
  exports: exportRouter,
  notifications: notificationRouter,
})
