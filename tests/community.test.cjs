const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const ts = require('typescript')
const { createClient } = require('@supabase/supabase-js')

// Exercise the installed Supabase client's request construction entirely offline.
function setup(rows = [], failure = false) {
  const calls = []
  const supabase = createClient('https://offline.invalid', 'test-only', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async (url, options) => {
        calls.push({ url: new URL(url), body: options.body && JSON.parse(options.body) })
        if (failure) return Response.json({ code: 'P0001', message: 'Discussion not found.' }, { status: 400 })
        return options.method === 'GET' ? Response.json(rows) : new Response(null, { status: 204 })
      },
    },
  })
  const api = {}
  const code = ts.transpileModule(readFileSync('src/data/community.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const storage = new Proxy({}, { get: () => assert.fail('Unexpected localStorage access') })
  new Function('exports', 'require', 'localStorage', code)(api, path => {
    assert.equal(path, '../lib/supabase')
    return { supabase }
  }, storage)
  return { api, calls }
}

test('Public discussions request only public fields and preserve original order below new posts', async () => {
  const { api, calls } = setup(['p4','p3','new','p2','older','p1'].map(id => ({ id, comments: [] })))
  assert.deepEqual((await api.loadPosts()).map(p => p.id), ['new','older','p1','p2','p3','p4'])
  const { pathname, searchParams } = calls[0].url
  assert.equal(pathname, '/rest/v1/community_posts')
  assert.equal(searchParams.get('select'), 'id,title,topic,author:author_name,date:created_at,body,reported,comments:community_comments(id,author:author_name,date:created_at,text)')
  assert.equal(searchParams.get('order'), 'created_at.desc,id.asc')
  assert.equal(searchParams.get('comments.order'), 'created_at.asc,id.asc')
})

test('Thread reads target one ID, keep reported replies and distinguish missing discussions', async () => {
  const thread = { id: 'p1', reported: true, comments: [{ id: 'c1' }] }
  const { api, calls } = setup([thread])
  assert.deepEqual(await api.loadPosts('p1'), [thread])
  assert.equal(calls[0].url.searchParams.get('id'), 'eq.p1')
  assert.deepEqual(await setup().api.loadPosts('missing'), [])
})

test('Only trimmed content and target IDs are sent to signed-in actions', async () => {
  const { api, calls } = setup()
  await api.createPost({ topic: 'General', title: ' Title ', body: ' Body ', author: 'fake', reported: true })
  await api.createComment('p2', ' Reply ')
  await api.reportPost('p2')
  assert.deepEqual(calls.map(c => [c.url.pathname, c.body]), [
    ['/rest/v1/rpc/create_community_post', { p_topic: 'General', p_title: 'Title', p_body: 'Body' }],
    ['/rest/v1/rpc/create_community_comment', { p_post_id: 'p2', p_text: 'Reply' }],
    ['/rest/v1/rpc/report_community_post', { p_post_id: 'p2' }],
  ])
})

test('Read and write failures surface without substituting browser discussions', async () => {
  const { api } = setup([], true)
  await assert.rejects(api.loadPosts(), /could not be loaded/)
  await assert.rejects(api.createComment('missing', 'text'), /Discussion not found/)
  await assert.rejects(api.reportPost('missing'), /Discussion not found/)
})

test('Migration uses profile identity and protects the first report', () => {
  const sql = readFileSync('supabase/migrations/015_community_actions.sql', 'utf8')
  assert.match(sql, /from public.profiles where id = auth.uid\(\)/)
  assert.match(sql, /where id = p_post_id and not reported/)
  assert.match(sql, /from public, anon, authenticated, service_role;/)
  assert.match(sql, /grant execute on function[^;]+to authenticated;/)
  assert.doesNotMatch(sql, /grant (insert|update|delete|all)/i)
})
