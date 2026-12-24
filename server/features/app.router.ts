import { notificationRouter } from '@udda/notifications/server/notifications.registry'
import { contactRouter } from './contacts/contacts.registry'
import { exportRouter } from './exports/exports.registry'
import { fileRouter } from './files/files.registry'
import { authed } from './app.implementer'
import { meRouter } from './me/me.registry'

export const router = authed.router({
  me: meRouter,
  contacts: contactRouter,
  files: fileRouter,
  exports: exportRouter,
  notifications: notificationRouter,
})
