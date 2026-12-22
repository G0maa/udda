/** Polls until `accept` holds. Returns the last value even when it never did, so the caller's `expect` reports it. */
export async function eventually<T>(read: () => Promise<T>, accept: (value: T) => boolean, timeoutMs = 15_000): Promise<T> {
  const deadline = Date.now() + timeoutMs
  let value = await read()
  while (!accept(value) && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 200))
    value = await read()
  }
  return value
}
