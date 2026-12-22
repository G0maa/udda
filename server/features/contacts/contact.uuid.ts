import { z } from 'zod'

export const ContactUuid = z.uuid().brand<'ContactUuid'>()
export type ContactUuid = z.output<typeof ContactUuid>
