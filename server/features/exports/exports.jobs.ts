// Job contracts: relative imports, package names and `#shared` only (bundled into cli.mjs).
import { exportContactsJob } from './export-contacts.job'
import { failContactExportJob } from './use-cases/fail-contact-export/fail-contact-export.job'

export const exportJobs = [exportContactsJob, failContactExportJob] as const
