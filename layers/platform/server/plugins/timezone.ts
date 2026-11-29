/** Timestamp columns are `timestamp without time zone` holding UTC, so the process requires `TZ=UTC`. */
export default defineNitroPlugin(() => {
  if (process.env.TZ !== 'UTC') {
    throw new Error(`TZ must be UTC (got ${process.env.TZ ?? 'unset'})`)
  }
})
