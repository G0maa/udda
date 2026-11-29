import type { CliContext, Command } from './command'

function usage(commands: Record<string, Command>): string {
  const lines = Object.values(commands).map(command => `  ${command.usage.padEnd(36)} ${command.description}`)
  return ['Usage: cli.mjs <command> [args]', '', ...lines].join('\n')
}

/** Entry point of `cli.mjs`: one binary with a subcommand per task. */
export async function runCli(
  commands: Record<string, Command>,
  argv: string[] = process.argv.slice(2),
  context: CliContext = { env: process.env, log: line => console.log(line) },
): Promise<number> {
  const [name, ...args] = argv
  const command = name === undefined ? undefined : commands[name]

  if (command === undefined) {
    context.log(usage(commands))
    return name === undefined || name === 'help' ? 0 : 1
  }

  return command.run(args, context)
}
