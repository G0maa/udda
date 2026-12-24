import { z } from 'zod'

/** Lower case, so the same address always compares equal. */
export const EmailSchema = z.email().toLowerCase()
