// Job contracts: relative imports and package names only (bundled into cli.mjs).
import { exportContactsJob } from './export-contacts.job'
import { failContactExportJob } from './use-cases/fail-contact-export/fail-contact-export.job'

export const exportJobs = [exportContactsJob, failContactExportJob] as const
