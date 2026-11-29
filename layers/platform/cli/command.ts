export interface CliContext {
  env: NodeJS.ProcessEnv
  log: (line: string) => void
}

export interface Command {
  description: string
  usage: string
  /** Returns the process exit code. */
  run(args: string[], context: CliContext): Promise<number>
}

export function defineCommand(command: Command): Command {
  return command
}

export function requireEnv(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name]

  if (value === undefined || value === '') {
    throw new Error(`Missing environment variable ${name}`)
  }

  return value
}
