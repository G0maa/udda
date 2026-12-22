import { describe, expect, it } from 'vitest'
import { defineCommand } from '../command'
import { runCli } from '../run'

function context() {
  const lines: string[] = []
  return { lines, context: { env: {}, log: (line: string) => lines.push(line) } }
}

const echo = defineCommand({
  description: 'Echo the arguments',
  usage: 'echo <words...>',
  async run(args, { log }) {
    log(args.join(' '))
    return 0
  },
})

describe('runCli', () => {
  it('dispatches to the command with the remaining arguments', async () => {
    const { lines, context: ctx } = context()

    expect(await runCli({ echo }, ['echo', 'a', 'b'], ctx)).toBe(0)
    expect(lines).toEqual(['a b'])
  })

  it('prints usage and fails for an unknown command', async () => {
    const { lines, context: ctx } = context()

    expect(await runCli({ echo }, ['nope'], ctx)).toBe(1)
    expect(lines.join('\n')).toContain('echo <words...>')
  })

  it('prints usage and succeeds for help or no command', async () => {
    expect(await runCli({ echo }, [], context().context)).toBe(0)
    expect(await runCli({ echo }, ['help'], context().context)).toBe(0)
  })
})
