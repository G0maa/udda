import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { issueTitle, openQuests, parseArgs, parseQuest, sortQuests, validateQuests } from './lib/quests.mjs'

const TEMPLATE_REPO = 'G0maa/udda'
const LABELS = [['quest', '5319e7'], ['core', '0e8a16'], ['side', 'fbca04']]
const READY_TIMEOUT_MS = 60_000
const READY_POLL_MS = 2_000

function fail(message) {
  console.error(message)
  process.exit(1)
}

function gh(args, input) {
  return execFileSync('gh', args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] })
}

function loadQuests() {
  const dir = new URL('../docs/onboarding/quests/', import.meta.url)
  let files
  try {
    files = readdirSync(dir).filter(name => name.endsWith('.md')).sort()
  }
  catch {
    fail('docs/onboarding/quests/ not found')
  }
  if (files.length === 0) fail('docs/onboarding/quests/ has no quest files')
  const quests = []
  const errors = []
  for (const file of files) {
    try {
      quests.push(parseQuest(readFileSync(new URL(file, dir), 'utf8'), file))
    }
    catch (error) {
      errors.push(error.message)
    }
  }
  return { quests, errors: [...errors, ...validateQuests(quests)] }
}

function repoExists(repo) {
  try {
    gh(['api', `repos/${repo}`])
    return true
  }
  catch {
    return false
  }
}

function waitForRepo(repo) {
  const deadline = Date.now() + READY_TIMEOUT_MS
  while (Date.now() < deadline) {
    try {
      gh(['api', `repos/${repo}`])
      return
    }
    catch {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, READY_POLL_MS)
    }
  }
  fail(`Timed out waiting for ${repo} to become available`)
}

let options
try {
  options = parseArgs(process.argv.slice(2))
}
catch (error) {
  fail(error.message)
}

const { quests, errors } = loadQuests()
if (errors.length > 0) fail(errors.join('\n'))

if (options.dryRun) {
  for (const quest of sortQuests(quests)) {
    console.log(`${issueTitle(quest)}  [quest, ${quest.track}]`)
  }
  process.exit(0)
}

try {
  gh(['auth', 'status'])
}
catch {
  fail('gh is not installed or not logged in (run gh auth login)')
}

const { repo } = options
try {
  if (options.create) {
    if (repoExists(repo)) {
      console.log(`${repo} already exists, skipping creation.`)
    }
    else {
      gh(['repo', 'create', repo, '--template', TEMPLATE_REPO, options.private ? '--private' : '--public'])
      waitForRepo(repo)
    }
  }
  for (const [name, color] of LABELS) {
    gh(['label', 'create', name, '--repo', repo, '--force', '--color', color])
  }
}
catch (error) {
  fail(String(error.stderr || error.message).trim())
}

const realGh = {
  issueNumbersByTitle() {
    const issues = JSON.parse(gh(['issue', 'list', '--repo', repo, '--state', 'all', '--limit', '1000', '--json', 'number,title']))
    return new Map(issues.map(issue => [issue.title, issue.number]))
  },
  createIssue(title, body, labels) {
    const url = gh(['issue', 'create', '--repo', repo, '--title', title, '--body-file', '-', '--label', labels.join(',')], body).trim()
    const match = /\/issues\/(\d+)$/.exec(url)
    if (!match) throw new Error(`Could not read the issue number from "${url}"`)
    return Number(match[1])
  },
}

try {
  const { created, skipped } = openQuests(quests, realGh)
  console.log(`Created ${created.length} issues, skipped ${skipped.length} that already existed.`)
  console.log(`https://github.com/${repo}/issues`)
}
catch (error) {
  fail(String(error.stderr || error.message).trim())
}
