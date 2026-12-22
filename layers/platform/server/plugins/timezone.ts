/** Dates rendered on the server and log times use the process time zone, so replicas must agree on `TZ=UTC`. */
export default defineNitroPlugin(() => {
  if (process.env.TZ !== 'UTC') {
    throw new Error(`TZ must be UTC (got ${process.env.TZ ?? 'unset'})`)
  }
})
