import { z } from 'zod'

/** Offset pagination: `?pagination[limit]=20&pagination[offset]=0`. */
export const PaginationQuerySchema = z.object({
  pagination: z.object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  }).default({ limit: 20, offset: 0 }),
})

export const PageMetaSchema = z.object({
  total: z.number().int(),
  limit: z.number().int(),
  offset: z.number().int(),
})
