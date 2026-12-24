import { randomUUID } from 'node:crypto'
import { toSqlExecutor } from '@udda/platform/server/lib/drizzle'
import { useEventBus } from '@udda/platform/server/lib/events/bus'
import { type NotificationsExecutor, notificationTypeConfig, useNotifications } from '../../notifications.config'
import { notificationCreated } from '../../notification.events'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import { NotificationUuid } from '../../../shared/notification.schemas'

export interface CreateNotificationCommand {
  type: string
  meta: Record<string, unknown>
  /** Never notified. `null` for system and partner notifications. */
  createdByUserUuid: UserUuid | null
}

/** Runs inside the caller's transaction: the row, the event and the fan-out job commit together. */
export async function createNotification(tx: NotificationsExecutor, command: CreateNotificationCommand): Promise<{ notificationUuid: NotificationUuid }> {
  notificationTypeConfig(command.type)
  const { tables } = useNotifications()
  const notificationUuid = NotificationUuid.parse(randomUUID())

  await tx.insert(tables.notification).values({
    uuid: notificationUuid,
    type: command.type,
    meta: command.meta,
    createdByUserUuid: command.createdByUserUuid,
  })
  await useEventBus().emit(notificationCreated, { uuid: notificationUuid, type: command.type }, {
    tx: toSqlExecutor(tx),
    userUuid: command.createdByUserUuid,
    subjectId: notificationUuid,
  })

  return { notificationUuid }
}
