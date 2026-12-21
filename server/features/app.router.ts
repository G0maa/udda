import { notificationRouter } from '@udda/notifications/server/notifications.router'
import { contactRouter } from './contacts/contact.router'
import { exportRouter } from './exports/export.router'
import { fileRouter } from './files/file.router'
import { authed } from './app.implementer'
import { meRouter } from './me/me.router'

export const router = authed.router({
  me: meRouter,
  contacts: contactRouter,
  files: fileRouter,
  exports: exportRouter,
  notifications: notificationRouter,
})
