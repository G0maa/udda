import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync, statSync } from 'node:fs'
import { basename, dirname, join, matchesGlob, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const RULES_DIR = '.claude/rules'
const SKILLS_DIR = '.claude/skills'

const EXPECTED_RULES: string[] = [
  'server/procedure.md',
  'server/use-case.md',
  'server/repository.md',
  'server/events.md',
  'server/jobs.md',
  'server/search.md',
  'db/migrations.md',
  'platform/layer.md',
  'app/data-fetching.md',
  'app/pages-components.md',
  'tests.md',
  'comments.md',
  'git-workflow.md',
]
const GLOBAL_RULES = ['comments.md', 'git-workflow.md']
const EXPECTED_SKILLS: string[] = ['full-stack-feature', 'local-env', 'resolve-npm-vulnerabilities']
/** Rules whose pattern also lives in the notifications layer, so a glob must reach it. */
const SHARED_PATTERN_RULES: string[] = ['server/procedure.md', 'server/use-case.md', 'server/jobs.md', 'app/data-fetching.md']

const REPO_PATH = /`((?:app|server|layers|shared|test|scripts|docs|i18n|\.claude)\/[^`\s]+)`/g

function read(path: string): string {
  return readFileSync(path, 'utf8')
}

function markdownFiles(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter(file => file.endsWith('.md'))
    .map(file => join(dir, file))
}

function ruleFiles(): string[] {
  return markdownFiles(RULES_DIR).map(file => relative(RULES_DIR, file))
}

function ruleFilesWithPaths(): string[] {
  return ruleFiles().filter(rule => !GLOBAL_RULES.includes(rule))
}

let tracked: string[] | undefined
function trackedFiles(): string[] {
  tracked ??= execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' }).trim().split('\n')
  return tracked
}

const SUITE_SUFFIX = /\.(unit|integration|e2e)\.test\.ts$/

/** Any extension: a `.test.tsx` or `.spec.mts` matches no suite's glob and would never run. */
function testFiles(): string[] {
  return trackedFiles().filter(file => /\.(test|spec)\.[cm]?[jt]sx?$/.test(file))
}

/** The YAML subset the harness uses: scalars and one string list (`paths:`). */
function frontmatter(md: string): { paths?: string[], name?: string, description?: string } {
  const block = /^---\n([\s\S]*?)\n---/.exec(md)?.[1]
  if (block === undefined) return {}
  const result: Record<string, string | string[]> = {}
  let list: string[] | undefined
  for (const line of block.split('\n')) {
    const item = /^\s+-\s+['"]?(.+?)['"]?\s*$/.exec(line)
    if (item && list) {
      list.push(item[1]!)
      continue
    }
    const entry = /^(\w+):\s*(.*)$/.exec(line)
    if (!entry) continue
    if (entry[2] === '') {
      list = []
      result[entry[1]!] = list
    }
    else {
      list = undefined
      result[entry[1]!] = entry[2]!.replace(/^['"]|['"]$/g, '')
    }
  }
  return result
}

function repoPaths(md: string): string[] {
  return [...md.matchAll(REPO_PATH)]
    .map(match => match[1]!.replace(/:\d+(-\d+)?$/, '').replace(/\/$/, ''))
    .filter(path => !/[*<{…]/.test(path))
}

function matchesAnyTracked(glob: string, prefix = ''): boolean {
  return trackedFiles().some(file => file.startsWith(prefix) && matchesGlob(file, glob))
}

describe('agent harness', () => {
  it('links AGENTS.md to .claude/CLAUDE.md', () => {
    expect(lstatSync('AGENTS.md').isSymbolicLink()).toBe(true)
    expect(readlinkSync('AGENTS.md')).toBe('.claude/CLAUDE.md')
  })

  it('has every expected rule, and only those', () => {
    expect(ruleFiles().sort()).toEqual([...EXPECTED_RULES].sort())
  })

  it('scopes every non-global rule with paths, each matching a tracked file', () => {
    for (const rule of ruleFilesWithPaths()) {
      const paths = frontmatter(read(join(RULES_DIR, rule))).paths ?? []
      expect(paths.length, rule).toBeGreaterThan(0)
      for (const glob of paths) {
        expect(matchesAnyTracked(glob), `${rule}: ${glob}`).toBe(true)
      }
    }
  })

  it('reaches the notifications layer with the rules whose pattern repeats there', () => {
    for (const rule of SHARED_PATTERN_RULES) {
      const paths = frontmatter(read(join(RULES_DIR, rule))).paths ?? []
      expect(paths.some(glob => matchesAnyTracked(glob, 'layers/notifications/')), rule).toBe(true)
    }
  })

  it('keeps every rule at 120 lines or fewer', () => {
    for (const rule of ruleFiles()) {
      expect(read(join(RULES_DIR, rule)).trimEnd().split('\n').length, rule).toBeLessThanOrEqual(120)
    }
  })

  it('names only repo paths that exist', () => {
    const files = [
      '.claude/CLAUDE.md',
      'README.md',
      ...markdownFiles(RULES_DIR),
      ...markdownFiles(SKILLS_DIR),
      ...markdownFiles('docs/onboarding'),
    ]
    const missing = files.flatMap(file => repoPaths(read(file)).filter(path => !existsSync(path)).map(path => `${file}: ${path}`))
    expect(missing).toEqual([])
  })

  it('gives every skill a SKILL.md with its name and a description', () => {
    const skills = existsSync(SKILLS_DIR) ? readdirSync(SKILLS_DIR) : []
    expect(skills.sort()).toEqual([...EXPECTED_SKILLS].sort())
    for (const skill of skills) {
      const meta = frontmatter(read(join(SKILLS_DIR, skill, 'SKILL.md')))
      expect(meta.name, skill).toBe(skill)
      expect(meta.description?.length ?? 0, skill).toBeGreaterThan(20)
    }
  })

  it('runs a Stop hook script that exists, is executable and calls real package scripts', () => {
    const settings = JSON.parse(read('.claude/settings.json'))
    const command: string = settings.hooks.Stop[0].hooks[0].command
    expect(command).toContain('.claude/hooks/verify.sh')
    expect(statSync('.claude/hooks/verify.sh').mode & 0o111).not.toBe(0)
    const scripts = JSON.parse(read('package.json')).scripts
    for (const name of ['lint', 'typecheck']) {
      expect(read('.claude/hooks/verify.sh')).toContain(`pnpm ${name}`)
      expect(scripts[name], name).toBeDefined()
    }
  })

  it('matches every .cron.ts with a cron-* compose service', async () => {
    const cronFiles = trackedFiles().filter(file => file.endsWith('.cron.ts'))
    expect(cronFiles, 'no .cron.ts files tracked').not.toHaveLength(0)

    const fromCode: string[] = []
    for (const file of cronFiles) {
      const exported = Object.values(await import(resolve(file))) as { job?: { name: string }, data?: unknown, schedule?: string }[]
      for (const cron of exported) {
        expect(cron.job?.name, `${file} exports a non-cron value`).toBeDefined()
        fromCode.push(`${cron.job!.name} ${JSON.stringify(cron.data)}`)
      }
    }

    const compose = read('docker-compose.yaml')
    const serviceCommand = /^ {2}(cron-[\w-]+):[\s\S]*?command: \['node', '\.output\/cli\.mjs', 'enqueue', '([^']+)', '([^']+)'\]/gm
    const fromCompose = [...compose.matchAll(serviceCommand)].map(([, , name, data]) => `${name} ${JSON.stringify(JSON.parse(data!))}`)
    expect(fromCompose, 'no cron-* compose services found').not.toHaveLength(0)
    expect(compose.match(/^ {2}cron-[\w-]+:/gm)).toHaveLength(fromCompose.length)

    expect(fromCode.sort()).toEqual(fromCompose.sort())
  })

  it('names the suite in every test file suffix', () => {
    expect(testFiles().filter(file => !/\.spec\.ts$/.test(file) && !SUITE_SUFFIX.test(file))).toEqual([])
  })

  it('keeps Playwright specs in test/fullstack', () => {
    expect(testFiles().filter(file => file.includes('.spec.') && !file.startsWith('test/fullstack/'))).toEqual([])
  })

  it('keeps every test outside test/ in a tests/ folder', () => {
    expect(testFiles().filter(file => !file.startsWith('test/') && basename(dirname(file)) !== 'tests')).toEqual([])
  })

  it('keeps e2e tests in test/e2e or in their use case', () => {
    const allowed = /^test\/e2e\/[^/]+$|\/use-cases\/[^/]+\/tests\/[^/]+$/
    expect(testFiles().filter(file => file.endsWith('.e2e.test.ts') && !allowed.test(file))).toEqual([])
  })

  it('keeps a test named after a use case in that use case', () => {
    const misplaced = testFiles().filter((file) => {
      const slice = basename(file).split('.')[0]!
      return basename(dirname(file)) === 'tests' && trackedFiles().some(other => other.startsWith(`${join(dirname(file), '..', 'use-cases', slice)}/`))
    })
    expect(misplaced).toEqual([])
  })
})
