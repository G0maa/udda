import { z } from 'zod'

export const UserUuid = z.uuid().brand<'UserUuid'>()
export type UserUuid = z.output<typeof UserUuid>
