import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { issueBody, issueTitle, missingSections, openQuests, parseArgs, parseQuest, sortQuests, validateQuests } from '../quests.mjs'

const sections = '## Goal\ng\n\n## Look at\nl\n\n## Hints\nh\n\n## Done when\nd\n\n## Further reading\nf'
const core = (order: number, depends: number[] = []) =>
  parseQuest(`---\ntitle: Core ${order}\ntrack: core\norder: ${order}\ndepends: [${depends.join(', ')}]\n---\n\n${sections}\n`, `0${order}.md`)
const side = (title: string) => parseQuest(`---\ntitle: ${title}\ntrack: side\n---\n${sections}\n`, `side-${title}.md`)

function fakeGh(existing: Record<string, number> = {}) {
  let next = 100
  const calls: { title: string, body: string, labels: string[] }[] = []
  return {
    calls,
    issueNumbersByTitle: () => new Map(Object.entries(existing)),
    createIssue(title: string, body: string, labels: string[]) {
      calls.push({ title, body, labels })
      return next++
    },
  }
}

describe('parseQuest', () => {
  it('reads frontmatter and body', () => {
    expect(core(3, [1, 2])).toMatchObject({ title: 'Core 3', track: 'core', order: 3, depends: [1, 2] })
    expect(core(3).body.startsWith('## Goal')).toBe(true)
  })
  it('parses CRLF files', () => {
    const quest = parseQuest(`---\r\ntitle: Win\r\ntrack: core\r\norder: 1\r\ndepends: []\r\n---\r\n${sections.replaceAll('\n', '\r\n')}`, 'w.md')
    expect(quest).toMatchObject({ title: 'Win', order: 1, depends: [] })
    expect(missingSections(quest.body)).toEqual([])
  })
  it('names the file when track is invalid', () => {
    expect(() => parseQuest('---\ntitle: X\ntrack: bonus\n---\n', 'bad.md')).toThrow('bad.md')
  })
})

describe('validateQuests', () => {
  it('accepts a valid set', () => expect(validateQuests([core(1), core(2, [1]), side('S')])).toEqual([]))
  it('rejects duplicate orders, unknown depends, side with order, missing sections', () => {
    const noSections = { ...side('T'), body: '## Goal\nx' }
    const sideWithOrder = { ...side('U'), order: 4 }
    expect(validateQuests([core(1), core(1), core(2, [9]), noSections, sideWithOrder])).toHaveLength(4)
  })
  it('rejects a core quest depending on itself or a later quest', () => {
    const errors = validateQuests([core(1, [1]), core(2, [3]), core(3)])
    expect(errors).toHaveLength(2)
    expect(errors[0]).toContain('01.md')
    expect(errors[1]).toContain('02.md')
  })
  it('rejects a core quest without a depends key', () => {
    const noDepends = parseQuest(`---\ntitle: T\ntrack: core\norder: 1\n---\n${sections}\n`, 'nd.md')
    const errors = validateQuests([noDepends])
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('nd.md')
  })
  it('rejects two side quests with the same title', () => {
    const errors = validateQuests([core(1), side('Dup'), side('Dup')])
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('side-Dup.md')
  })
})

it('sorts core by order then side by title, and titles issues', () => {
  const sorted = sortQuests([side('B'), core(2, [1]), side('A'), core(1)])
  expect(sorted.map(issueTitle)).toEqual(['Quest 01: Core 1', 'Quest 02: Core 2', 'Side quest: A', 'Side quest: B'])
})

it('appends Depends on lines', () => {
  expect(issueBody(core(3, [1, 2]), new Map([[1, 10], [2, 11]]), 11)).toMatch(/\n\nDepends on #10, #11$/)
  expect(issueBody(side('S'), new Map(), 17)).toMatch(/\n\nDepends on #17$/)
  expect(issueBody(core(1), new Map(), undefined)).not.toContain('Depends on')
})

describe('openQuests', () => {
  it('creates every quest in order with labels', () => {
    const gh = fakeGh()
    openQuests([side('S'), core(2, [1]), core(1)], gh)
    expect(gh.calls.map(c => c.title)).toEqual(['Quest 01: Core 1', 'Quest 02: Core 2', 'Side quest: S'])
    expect(gh.calls[0]!.labels).toEqual(['quest', 'core'])
    expect(gh.calls[2]!.labels).toEqual(['quest', 'side'])
    expect(gh.calls[1]!.body).toMatch(/Depends on #100$/)
  })
  it('skips existing titles on a rerun and still links to them', () => {
    const gh = fakeGh({ 'Quest 01: Core 1': 7, 'Quest 02: Core 2': 8 })
    const result = openQuests([core(1), core(2, [1]), core(3, [2]), side('S')], gh)
    expect(result.skipped).toEqual(['Quest 01: Core 1', 'Quest 02: Core 2'])
    expect(gh.calls[0]!.body).toMatch(/Depends on #8$/)
    expect(gh.calls[1]!.body).toMatch(/Depends on #100$/)
  })
})

describe('parseArgs', () => {
  it('reads repo and flags', () => {
    expect(parseArgs(['me/todos', '--create', '--private'])).toEqual({ repo: 'me/todos', create: true, private: true, dryRun: false })
    expect(parseArgs(['me/todos', '--dry-run'])).toMatchObject({ dryRun: true, create: false })
  })
  it.each([[[]], [['todos']], [['me/todos', '--force']], [['me/todos', '--private']]])('rejects %j', (argv) => {
    expect(() => parseArgs(argv)).toThrow('usage:')
  })
})

it('keeps every onboarding quest well formed', () => {
  const dir = new URL('../../../docs/onboarding/quests/', import.meta.url)
  const quests = readdirSync(dir).filter(file => file.endsWith('.md')).map(file => parseQuest(readFileSync(new URL(file, dir), 'utf8'), file))
  expect(quests.filter(q => q.track === 'core')).toHaveLength(10)
  expect(quests.filter(q => q.track === 'side')).toHaveLength(8)
  expect(validateQuests(quests)).toEqual([])
})
