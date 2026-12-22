import { describe, expect, it, vi } from 'vitest'
import { createSseResponse, type SseChannel } from '../sse'

const decoder = new TextDecoder()

function open(signal = new AbortController().signal) {
  let channel!: SseChannel
  const cleanup = vi.fn()
  const response = createSseResponse(signal, (opened) => {
    channel = opened
    return cleanup
  })
  const reader = response.body!.getReader()
  const read = async () => {
    const { done, value } = await reader.read()
    return done ? null : decoder.decode(value)
  }
  return { response, channel, cleanup, reader, read }
}

describe('createSseResponse', () => {
  it('formats an event as "event: <name>\\ndata: <data>\\n\\n"', async () => {
    const { channel, read } = open()

    channel.push({ event: 'ready', data: '{"a":1}' })

    expect(await read()).toBe('event: ready\ndata: {"a":1}\n\n')
  })

  it('splits multi-line data into one data line each', async () => {
    const { channel, read } = open()

    channel.push({ event: 'm', data: 'a\nb' })

    expect(await read()).toBe('event: m\ndata: a\ndata: b\n\n')
  })

  it('sets the event-stream headers', () => {
    const { response } = open()

    expect(response.headers.get('content-type')).toBe('text/event-stream')
    expect(response.headers.get('cache-control')).toContain('no-cache')
    expect(response.headers.get('x-accel-buffering')).toBe('no')
  })

  it('cleans up once when the request aborts', async () => {
    const controller = new AbortController()
    const { cleanup, read } = open(controller.signal)

    controller.abort()
    controller.abort()

    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(await read()).toBeNull()
  })

  it('cleans up once when the consumer cancels', async () => {
    const { cleanup, reader } = open()

    await reader.cancel()

    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('cleans up once on close() and ignores later pushes', async () => {
    const { channel, cleanup, read } = open()

    channel.close()
    channel.push({ event: 'late', data: '' })

    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(await read()).toBeNull()
  })

  it('cleans up immediately when the request was already aborted', () => {
    const controller = new AbortController()
    controller.abort()

    const { cleanup } = open(controller.signal)

    expect(cleanup).toHaveBeenCalledTimes(1)
  })
})
