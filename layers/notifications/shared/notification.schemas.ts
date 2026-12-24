import { z } from 'zod'

export const NotificationUuid = z.uuid().brand<'NotificationUuid'>()
export type NotificationUuid = z.output<typeof NotificationUuid>
