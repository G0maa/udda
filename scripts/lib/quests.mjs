export const REQUIRED_SECTIONS = ['Goal', 'Look at', 'Hints', 'Done when', 'Further reading']

export function parseQuest(markdown, file) {
  const text = markdown.replaceAll('\r\n', '\n')
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text)
  if (!match) throw new Error(`${file}: missing frontmatter`)
  const fields = {}
  for (const line of match[1].split('\n')) {
    const colon = line.indexOf(':')
    if (colon > 0) fields[line.slice(0, colon).trim()] = line.slice(colon + 1).trim()
  }
  if (!fields.title) throw new Error(`${file}: missing title`)
  if (fields.track !== 'core' && fields.track !== 'side') {
    throw new Error(`${file}: track must be core or side, got "${fields.track ?? ''}"`)
  }
  const quest = {
    file,
    title: fields.title,
    track: fields.track,
    depends: parseList(fields.depends),
    dependsDeclared: fields.depends !== undefined,
    body: match[2].trim(),
  }
  if (fields.order !== undefined && fields.order !== '') quest.order = Number(fields.order)
  return quest
}

function parseList(value) {
  const inner = (value ?? '').replace(/^\[/, '').replace(/\]$/, '').trim()
  return inner === '' ? [] : inner.split(',').map(item => Number(item.trim()))
}

export function missingSections(body) {
  const headings = body.replaceAll('\r\n', '\n').split('\n').filter(line => line.startsWith('## ')).map(line => line.slice(3).trim())
  let cursor = 0
  const missing = []
  for (const name of REQUIRED_SECTIONS) {
    const at = headings.indexOf(name, cursor)
    if (at === -1) missing.push(name)
    else cursor = at + 1
  }
  return missing
}

export function validateQuests(quests) {
  const errors = []
  const coreOrders = new Map()
  for (const quest of quests.filter(q => q.track === 'core')) {
    if (!Number.isInteger(quest.order)) {
      errors.push(`${quest.file}: core quest needs an integer order`)
      continue
    }
    coreOrders.set(quest.order, [...(coreOrders.get(quest.order) ?? []), quest.file])
  }
  for (const [order, files] of coreOrders) {
    if (files.length > 1) errors.push(`${files[0]}: duplicate core order ${order} (${files.join(', ')})`)
  }
  const sideTitles = new Map()
  for (const quest of quests.filter(q => q.track === 'side')) {
    sideTitles.set(quest.title, [...(sideTitles.get(quest.title) ?? []), quest.file])
  }
  for (const [title, files] of sideTitles) {
    if (files.length > 1) errors.push(`${files[0]}: duplicate side quest title "${title}" (${files.join(', ')})`)
  }
  for (const quest of quests) {
    if (quest.track === 'side' && quest.order !== undefined) errors.push(`${quest.file}: side quest must not have an order`)
    if (quest.track === 'side' && quest.depends.length > 0) errors.push(`${quest.file}: side quest must not have depends`)
    if (quest.track === 'core') {
      if (quest.dependsDeclared === false) errors.push(`${quest.file}: core quest needs a depends list (use [] for none)`)
      const unknown = quest.depends.filter(order => !coreOrders.has(order))
      if (unknown.length > 0) errors.push(`${quest.file}: depends on unknown core order ${unknown.join(', ')}`)
      const notEarlier = quest.depends.filter(order => coreOrders.has(order) && order >= quest.order)
      if (notEarlier.length > 0) errors.push(`${quest.file}: depends on core order ${notEarlier.join(', ')}, which is not earlier than its own order ${quest.order}`)
    }
    const missing = missingSections(quest.body)
    if (missing.length > 0) errors.push(`${quest.file}: missing sections ${missing.join(', ')}`)
  }
  return errors
}

export function sortQuests(quests) {
  const core = quests.filter(q => q.track === 'core').sort((a, b) => a.order - b.order)
  const side = quests.filter(q => q.track === 'side').sort((a, b) => a.title.localeCompare(b.title))
  return [...core, ...side]
}

export function issueTitle(quest) {
  return quest.track === 'core'
    ? `Quest ${String(quest.order).padStart(2, '0')}: ${quest.title}`
    : `Side quest: ${quest.title}`
}

export function issueBody(quest, issueByOrder, lastCoreIssue) {
  const numbers = quest.track === 'core'
    ? quest.depends.map(order => issueByOrder.get(order)).filter(number => number !== undefined)
    : lastCoreIssue === undefined ? [] : [lastCoreIssue]
  if (numbers.length === 0) return quest.body
  return `${quest.body}\n\nDepends on ${numbers.map(number => `#${number}`).join(', ')}`
}

export function openQuests(quests, gh) {
  const existing = gh.issueNumbersByTitle()
  const issueByOrder = new Map()
  const created = []
  const skipped = []
  let lastCoreIssue
  for (const quest of sortQuests(quests)) {
    const title = issueTitle(quest)
    let number = existing.get(title)
    if (number === undefined) {
      number = gh.createIssue(title, issueBody(quest, issueByOrder, lastCoreIssue), ['quest', quest.track])
      created.push(title)
    }
    else {
      skipped.push(title)
    }
    if (quest.track === 'core') {
      issueByOrder.set(quest.order, number)
      lastCoreIssue = number
    }
  }
  return { created, skipped }
}

const USAGE = 'usage: node scripts/onboarding-start.mjs <owner/repo> [--create] [--private] [--dry-run]'

export function parseArgs(argv) {
  const options = { repo: '', create: false, private: false, dryRun: false }
  for (const arg of argv) {
    if (arg === '--create') options.create = true
    else if (arg === '--private') options.private = true
    else if (arg === '--dry-run') options.dryRun = true
    else if (arg.startsWith('-') || options.repo !== '') throw new Error(USAGE)
    else options.repo = arg
  }
  if (!/^[\w.-]+\/[\w.-]+$/.test(options.repo) || (options.private && !options.create)) throw new Error(USAGE)
  return options
}
