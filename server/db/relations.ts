import { relations } from 'drizzle-orm/relations'
import { file, contact, user, notification, userRole, role, userNotification } from './schema'

export const contactRelations = relations(contact, ({ one }) => ({
  file_fileUuid: one(file, {
    fields: [contact.fileUuid],
    references: [file.uuid],
    relationName: 'contact_fileUuid_file_uuid',
  }),
  file_avatarUuid: one(file, {
    fields: [contact.avatarUuid],
    references: [file.uuid],
    relationName: 'contact_avatarUuid_file_uuid',
  }),
}))

export const fileRelations = relations(file, ({ one, many }) => ({
  contacts_fileUuid: many(contact, {
    relationName: 'contact_fileUuid_file_uuid',
  }),
  contacts_avatarUuid: many(contact, {
    relationName: 'contact_avatarUuid_file_uuid',
  }),
  user: one(user, {
    fields: [file.uploaderUuid],
    references: [user.uuid],
  }),
}))

export const userRelations = relations(user, ({ many }) => ({
  files: many(file),
  notifications: many(notification),
  userRoles: many(userRole),
}))

export const notificationRelations = relations(notification, ({ one, many }) => ({
  user: one(user, {
    fields: [notification.createdByUserUuid],
    references: [user.uuid],
  }),
  userNotifications: many(userNotification),
}))

export const userRoleRelations = relations(userRole, ({ one }) => ({
  user: one(user, {
    fields: [userRole.userUuid],
    references: [user.uuid],
  }),
  role: one(role, {
    fields: [userRole.roleUuid],
    references: [role.uuid],
  }),
}))

export const roleRelations = relations(role, ({ many }) => ({
  userRoles: many(userRole),
}))

export const userNotificationRelations = relations(userNotification, ({ one }) => ({
  notification: one(notification, {
    fields: [userNotification.notificationUuid],
    references: [notification.uuid],
  }),
}))
