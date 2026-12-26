// Offline SQL contract checks. Actual database behavior requires PostgreSQL.
const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const sql = readFileSync('supabase/migrations/016_partner_application_review.sql', 'utf8')
  .replace(/--.*/g, '').replace(/\s+/g, ' ').trim()
const signature = 'medanet_private.review_partner_application(uuid,text,text)'

test('Only postgres is granted review access and the caller supplies its own privileges', () => {
  assert.ok(sql.startsWith('begin; create function medanet_private.review_partner_application('))
  assert.match(sql, /security invoker set search_path = ''/)
  assert.match(sql, /current_user <> 'postgres' then raise exception/)
  assert.ok(sql.endsWith('revoke all on function ' + signature +
    ' from public, anon, authenticated, service_role; grant execute on function ' + signature + ' to postgres; commit;'))
  assert.doesNotMatch(sql, /security definer|create function public\.|alter table|delete from/i)
})

test('Review locks the application and checks membership before creating a partner', () => {
  assert.match(sql, /where id = p_application_id for update; .*application.status <> 'pending' then raise exception .*where id = application.user_id for update; .*existing_partner is not null then raise exception .*insert into public.partners/)
  assert.match(sql, /on conflict do nothing returning id into new_partner; if not found then raise exception/)
  assert.doesNotMatch(sql, /exception when|update public.partners/)
})

test('Only approvals link profiles, declines require a reason and keep history', () => {
  assert.match(sql, /p_decision is null or p_decision not in \('approved', 'declined'\)/)
  assert.match(sql, /p_decision = 'declined' and coalesce\(p_reason, ''\) !~ '\\S' then raise exception/)
  assert.match(sql, /if p_decision = 'approved' then insert into public.partners .*update public.profiles set partner_id = new_partner where id = application.user_id; end if; update public.partner_applications set status = p_decision, reviewed_at = now\(\), partner_id = new_partner, reason = case when p_decision = 'declined' then btrim\(p_reason\) else '' end where id = application.id;/)
})

test('Verification only reads metadata and records', () => {
  const query = readFileSync('supabase/tests/partner_review.sql', 'utf8')
    .replace(/--.*/g, '').replace(/'[^']*'/g, '')
  assert.doesNotMatch(query, /\b(insert|update|delete|alter|grant|revoke|call|create|drop|review_partner_application)\b/i)
  assert.equal(query.split(';').length, 2)
})
