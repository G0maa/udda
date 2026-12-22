INSERT INTO public."user" (user_id, email, first_name, last_name)
VALUES ('test-admin', 'test-admin@udda.local', 'Test', 'Admin')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.user_role (user_uuid, role_uuid)
SELECT u.uuid, r.uuid
FROM public."user" u, public.role r
WHERE u.user_id = 'test-admin' AND r.name = 'Udda admin'
ON CONFLICT DO NOTHING;

INSERT INTO public.role (name, permissions, is_default, is_system_admin)
VALUES ('Contact viewer', '{contact.read}', false, false)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public."user" (user_id, email, first_name, last_name)
VALUES ('test-viewer', 'test-viewer@udda.local', 'Test', 'Viewer')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.user_role (user_uuid, role_uuid)
SELECT u.uuid, r.uuid
FROM public."user" u, public.role r
WHERE u.user_id = 'test-viewer' AND r.name = 'Contact viewer'
ON CONFLICT DO NOTHING;

INSERT INTO public."user" (user_id, email, first_name, last_name)
SELECT current_setting('udda.dev_admin_user_id', true), 'admin@udda.local', 'Udda', 'Admin'
WHERE NULLIF(current_setting('udda.dev_admin_user_id', true), '') IS NOT NULL
ON CONFLICT (email) DO UPDATE SET user_id = EXCLUDED.user_id, updated_at = now();

INSERT INTO public.user_role (user_uuid, role_uuid)
SELECT u.uuid, r.uuid
FROM public."user" u, public.role r
WHERE u.email = 'admin@udda.local' AND r.name = 'Udda admin'
ON CONFLICT DO NOTHING;
