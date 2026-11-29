export type Quest = {
  file: string
  title: string
  track: 'core' | 'side'
  order?: number
  depends: number[]
  dependsDeclared?: boolean
  body: string
}

export type Gh = {
  issueNumbersByTitle(): Map<string, number>
  createIssue(title: string, body: string, labels: string[]): number
}

export const REQUIRED_SECTIONS: readonly string[]
export function parseQuest(markdown: string, file: string): Quest
export function missingSections(body: string): string[]
export function validateQuests(quests: Quest[]): string[]
export function sortQuests(quests: Quest[]): Quest[]
export function issueTitle(quest: Quest): string
export function issueBody(quest: Quest, issueByOrder: Map<number, number>, lastCoreIssue: number | undefined): string
export function openQuests(quests: Quest[], gh: Gh): { created: string[], skipped: string[] }
export function parseArgs(argv: string[]): { repo: string, create: boolean, private: boolean, dryRun: boolean }
