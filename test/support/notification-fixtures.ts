import type pg from 'pg'

/** A second admin: the creator is never notified, so tests send from admin 2 to admin. */
export const ADMIN_2 = { sub: 'test-admin-2', email: 'test-admin-2@udda.local' } as const

export async function ensureSecondAdmin(pool: pg.Pool): Promise<void> {
  await pool.query(
    `INSERT INTO public."user" (user_id, email, first_name, last_name) VALUES ($1, $2, 'Test', 'Admin 2')
     ON CONFLICT (user_id) DO NOTHING`,
    [ADMIN_2.sub, ADMIN_2.email],
  )
  await pool.query(
    `INSERT INTO public.user_role (user_uuid, role_uuid)
     SELECT u.uuid, r.uuid FROM public."user" u, public.role r
     WHERE u.user_id = $1 AND r.name = 'Udda admin'
     ON CONFLICT DO NOTHING`,
    [ADMIN_2.sub],
  )
}

export async function resetNotifications(pool: pg.Pool): Promise<void> {
  await pool.query('DELETE FROM public.user_notification')
  await pool.query('DELETE FROM public.notification')
  await pool.query(`DELETE FROM public.domain_event_log WHERE subject_type = 'notification'`)
  const { rows } = await pool.query<{ exists: boolean }>(`SELECT to_regclass('boss.job') IS NOT NULL AS exists`)

  if (rows[0]!.exists) {
    await pool.query(`DELETE FROM boss.job WHERE name LIKE 'notifications.%'`)
  }
}
