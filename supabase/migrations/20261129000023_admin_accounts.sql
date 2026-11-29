-- One row per workspace for the Desk Frog owner's admin screen. Service role only.
create or replace function public.admin_accounts()
returns table (
  id uuid, name text, plan_id text, plan_name text, price_cents int, status text, trusted boolean,
  owner_email text, owner_last_sign_in timestamptz, created_at timestamptz,
  contacts bigint, sends_month bigint, sends_total bigint, campaigns_sent bigint, last_campaign_at timestamptz,
  subscription_status text, billing_cycle text, paid_through date, cancel_at date, paused_at timestamptz,
  referred_by text, paid_total_cents bigint
)
language sql stable security definer set search_path = public, auth
as $$
  select w.id, w.name, w.plan_id, p.name, p.price_cents, w.status::text, w.trusted,
    o.email::text, o.last_sign_in_at, w.created_at,
    (select count(*) from contacts c where c.workspace_id = w.id and c.status = 'subscribed'),
    (select coalesce(sum(u.sends),0) from usage_daily u where u.workspace_id = w.id and u.day >= date_trunc('month', now())::date),
    (select coalesce(sum(u.sends),0) from usage_daily u where u.workspace_id = w.id),
    (select count(*) from campaigns k where k.workspace_id = w.id and k.status in ('sending','sent')),
    (select max(k.started_at) from campaigns k where k.workspace_id = w.id),
    w.subscription_status, w.billing_cycle, w.paid_through::date, w.cancel_at::date, w.paused_at,
    w.referred_by::text,
    (select coalesce(sum(i.amount_cents),0) from invoices i where i.workspace_id = w.id and i.status = 'paid')
  from workspaces w
  join plans p on p.id = w.plan_id
  left join lateral (
    select u.email, u.last_sign_in_at from workspace_members m join auth.users u on u.id = m.user_id
    where m.workspace_id = w.id order by (m.role = 'owner') desc, m.created_at limit 1
  ) o on true
  order by w.created_at desc;
$$;
revoke all on function public.admin_accounts() from public, anon, authenticated;
grant execute on function public.admin_accounts() to service_role;
