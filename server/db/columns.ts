import { customType } from 'drizzle-orm/pg-core'

export { timestamps, timestamptzColumn } from '../../layers/platform/server/lib/columns'

/** `date` as 'YYYY-MM-DD' both ways. */
export const isoDate = customType<{ data: string, driverData: string }>({
  dataType: () => 'date',
  fromDriver: value => value,
  toDriver: value => value,
})
