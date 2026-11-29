import { PgBoss } from 'pg-boss'

export interface BossOptions {
  connectionString: string
  schema: string
  applicationName: string
  max: number
  /** Maintenance and heartbeat monitoring. Workers supervise; web replicas only send. */
  supervise: boolean
}

export function createBoss(options: BossOptions): PgBoss {
  const boss = new PgBoss({
    connectionString: options.connectionString,
    schema: options.schema,
    application_name: options.applicationName,
    max: options.max,
    // Schema and queues are created by `cli.mjs migrate`, never on app startup.
    migrate: false,
    createSchema: false,
    supervise: options.supervise,
    monitorIntervalSeconds: 10,
    // Jobs whose heartbeat stopped (killed worker) are failed into retry by the supervise pass, which
    // runs every max(monitor, supervise) seconds; the 60 s default made heartbeatSeconds: 10 moot.
    superviseIntervalSeconds: 10,
    // Workers skip singleton keys that the cached queue stats list as active (`singletons_active`).
    // With the default 60 s cache, the next job for the same key (a user's second export, the retry
    // of a killed job) waited up to a minute. 5 s bounds it to monitor + cache ≈ 15 s.
    queueCacheIntervalSeconds: 5,
    // Cron stays a Kubernetes CronJob; pg-boss schedule() is only documented as an alternative.
    schedule: false,
  })

  boss.on('error', error => console.error('[jobs]', error))

  return boss
}

export async function installBossSchema(connectionString: string, schema: string): Promise<void> {
  const boss = new PgBoss({
    connectionString,
    schema,
    application_name: 'udda-migrate-boss',
    max: 1,
    migrate: true,
    createSchema: true,
    supervise: false,
    schedule: false,
  })

  boss.on('error', error => console.error('[jobs]', error))
  await boss.start()
  await boss.stop({ graceful: false, close: true })
}
