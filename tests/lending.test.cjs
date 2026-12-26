// Run from the project root with node --test tests/lending.test.cjs.
// Load the TypeScript modules in memory with a fake network transport.
// Never import the project's configured client or read .env files.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
const { createClient } = require('@supabase/supabase-js')
const { createElement: h } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const { MemoryRouter } = require('react-router')
const path = require('node:path').posix

const id = 'wheelchair-1'
const partner = { id: 'sarajevo-mobility-hub', name: 'Sarajevo Mobility Hub' }
const user = { id: 'member', name: 'Demo' }
const form = {
  equipmentId: id, pickupDate: '2026-12-27', returnDate: '2027-01-03', terms: true,
  contact: { name: 'Demo', phone: '123456', email: 'demo@example.test' },
}
const data = {
  today: form.pickupDate, issues: [], loans: [], linkedOffers: [], offers: [],
  requests: [{ ...form, id: 'request', partnerId: partner.id, userId: user.id, status: 'pending', unitName: 'Manual Wheelchair' }],
  equipment: [{ id, partnerId: partner.id, name: 'Manual Wheelchair', source: 'stock', status: 'available' }],
}
const calls = []
let failure
const supabase = createClient('https://offline.invalid', 'test-only', {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: async (url, options) => {
    const action = new URL(url).pathname.split('/').pop()
    const args = JSON.parse(options.body)
    calls.push({ action, args })
    if (failure) return Response.json(failure, { status: 403 })
    if (action === 'lending_records') return Response.json(data)
    if (action === 'catalog_with_images') return Response.json([{
      id, partner_id: partner.id, name: 'Manual Wheelchair', photo: null,
      checked_on: data.today, availability: 'Available today', accepts_requests: true,
    }])
    if (action === 'equipment_available') return Response.json(true)
    if (action === 'lending_action') return new Response(null, { status: 204 })
    throw Error('Unexpected network call')
  } },
})
const memory = new Map([['medanet.accounts.v1', JSON.stringify({
  equipment: [{ id, status: 'hold' }], issues: [{ equipmentId: id, status: 'open' }], offers: [],
})]])
let reads = 0
const storage = {
  getItem(key) { reads++; return memory.get(key) ?? null },
  setItem() { throw Error('Unexpected storage write') },
}
const modules = {
  'src/data/session': { getAccount: () => ({ user: { ...user, partnerId: partner.id }, partners: [partner] }) },
  'src/lib/supabase': { supabase },
  'src/components/Lending': { useLending: () => ({ data }) },
  'src/components/Accounts': { useAccounts: () => ({ user, partner, partners: [partner] }) },
}
function load(name) {
  if (modules[name]) return modules[name]
  const fileName = name + (fs.existsSync(name + '.ts') ? '.ts' : '.tsx')
  const source = fs.readFileSync(fileName, 'utf8')
  const code = ts.transpileModule(source, { fileName, compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  } }).outputText
  const result = modules[name] = {}
  const resolve = ref => ref.startsWith('.') ? load(path.join(path.dirname(name), ref)) : require(ref)
  new Function('exports', 'require', 'localStorage', code)(result, resolve, storage)
  return result
}
const api = load('src/data/lending')
const catalog = load('src/data/catalogView')

test('wheelchair dates and submission ignore a stale local hold and issue', async () => {
  const details = fs.readFileSync('src/pages/EquipmentDetails.tsx', 'utf8')
  assert.doesNotMatch(details, /readData|localStorage|checkDates|availableEquipment/)
  assert.match(details, /await createBorrowRequest/)
  assert.equal(await catalog.checkAvailability(id, form.pickupDate, form.returnDate), true)
  await api.createBorrowRequest(form)
  const { equipmentId, ...values } = form
  assert.deepEqual(calls[0].args, { p_equipment_id: id, p_pickup: form.pickupDate, p_return: form.returnDate })
  assert.deepEqual(calls[1], { action: 'lending_action', args: { p_action: 'request', p_id: equipmentId, p_values: values } })
  assert.equal(reads, 0)
})

test('RPC errors propagate and never create local records', async () => {
  try {
    failure = { code: '42501', message: 'Access denied.' }
    await assert.rejects(api.decideRequest('foreign', 'approve'), /Access denied/)
    await assert.rejects(api.loadLending(true, new AbortController().signal), /Could not load/)
    failure = { code: 'P0001', message: 'These dates conflict with an existing loan.' }
    await assert.rejects(api.decideRequest('second', 'approve'), /dates conflict/)
    await assert.rejects(api.createBorrowRequest(form), /dates conflict/)
    assert.equal(reads, 0)
  } finally {
    failure = undefined
  }
})

test('inventory, loan, issue and collection actions route to the protected RPC', async () => {
  const start = calls.length
  await api.addEquipment({ name: 'Test' })
  for (const action of ['edit', 'hold', 'inspect', 'clean', 'publish', 'archive']) await api.updateEquipment(id, action)
  for (const action of ['approve', 'decline', 'cancel']) await api.decideRequest('r', action)
  for (const action of ['pickup', 'extend', 'approve extension', 'decline extension', 'return', 'archive']) {
    await api.updateLoan('l', action, { extensionId: 'ext' })
  }
  await api.reportIssue('l', { type: 'Damage', notes: 'Test' })
  await api.reportIssue('l', { type: 'Damage', notes: 'Staff test' }, true)
  await api.reviewIssue('i', { notes: 'Review' })
  await api.reviewIssue('i', { notes: 'Resolved', status: 'resolved' })
  await api.updateCollection('o', 'recall')
  await api.updateCollection('o', 'collect', 'Done')
  const sent = calls.slice(start)
  assert(sent.every(call => call.action === 'lending_action'))
  assert.deepEqual(sent.map(call => call.args.p_action), [
    'add','edit','hold','inspect','clean','publish','archive unit','approve','decline','cancel',
    'pickup','extend','approve extension','decline extension','return','archive loan',
    'report','staff report','review','resolve','recall','collect',
  ])
  assert.equal(reads, 0)
})

test('My Activity shows request history without staff inventory and dashboard hides self approval', async () => {
  const render = (module, url) => renderToStaticMarkup(h(MemoryRouter, { initialEntries: [url] }, h(load(module).default)))
  for (const staff of [false, true]) {
    const result = await api.loadLending(staff, new AbortController().signal)
    assert.equal(calls.at(-1).args.p_staff, staff)
    assert.equal(result.today, form.pickupDate)
  }
  const equipment = data.equipment
  data.equipment = []
  assert.match(render('src/pages/MyActivity', '/account/activity'), /Cancel request/)
  data.equipment = equipment
  const dashboard = () => render('src/pages/PartnerDashboard', '/partner/dashboard?tab=requests')
  assert.match(dashboard(), /Manual Wheelchair/)
  assert.doesNotMatch(dashboard(), /Approve and reserve/)
  data.requests[0].userId = 'other'
  assert.match(dashboard(), /Approve and reserve/)
  data.requests[0].userId = user.id
})

test('dashboard distinguishes future reservations, current bookings and overdue loans', () => {
  const { inventoryStatus } = load('src/pages/dashboard/Inventory')
  const { loanStatus } = load('src/data/availability')
  const unit = data.equipment[0]
  const loan = { equipmentId: id, status: 'reserved', pickupDate: '2026-12-28', returnDate: '2026-12-30' }
  const snapshot = { ...data, loans: [loan] }
  assert.equal(inventoryStatus(unit, snapshot), 'available')
  snapshot.today = loan.returnDate
  assert.equal(inventoryStatus(unit, snapshot), 'reserved')
  loan.status = 'active'
  assert.equal(loanStatus(loan, '2026-12-31'), 'overdue')
  assert.equal(inventoryStatus({ ...unit, recalled: true }, snapshot), 'recall requested')
})

test('catalogue keeps the bundled wheelchair ID and availability', async () => {
  const [item] = await catalog.loadCatalog(id, partner.id)
  assert.equal(item.id, id)
  assert.equal(item.photo, undefined)
  assert.equal(item.partnerId, partner.id)
  assert(item.availability.availableToday && item.acceptsRequests)
  assert.deepEqual(calls.at(-1).args, { p_equipment_id: id, p_partner_id: partner.id })
})

test('browser offers cannot replace shared inventory or rewrite legacy history', () => {
  const legacy = memory.get('medanet.accounts.v1')
  const key = 'medanet.offers.v1'
  const store = load('src/data/store')
  const offers = load('src/data/offers')
  const count = calls.length
  storage.setItem = (name, value) => {
    assert.equal(name, key)
    memory.set(name, value)
  }
  memory.set(key, JSON.stringify([
    { id: 'O-03' }, { id: 'O-04' },
    { id: 'browser', partnerId: partner.id, userId: user.id, status: 'accepted', type: 'donation' },
  ]))
  assert.deepEqual(store.readOffers().map(o => o.id), ['browser'])
  offers.updateOffer('browser', 'handover', { terms: true })
  const [offer] = store.readOffers()
  assert.equal(offer.status, 'received')
  assert.equal(offer.equipmentId, undefined)
  assert.equal(memory.get('medanet.accounts.v1'), legacy)
  assert.equal(calls.length, count)
})

test('archived inventory shows Restore unit only for eligible organization stock', async () => {
  const { default: Inventory, inventoryStatus } = load('src/pages/dashboard/Inventory')
  const archived = { ...data.equipment[0], status: 'archived' }
  const render = row => renderToStaticMarkup(h(Inventory, { row, status: inventoryStatus(row, data) }))
  assert.match(render(archived), />archived</)
  assert.match(render(archived), /Restore unit/)
  assert.doesNotMatch(render(archived), /Edit details|Publish|Archive unit/)
  for (const change of [{ partnerId: 'another' }, { source: 'temporary' }, { recalled: true }, { status: 'available' }]) {
    assert.doesNotMatch(render({ ...archived, ...change }), /Restore unit/)
  }
  for (const status of ['reserved', 'active']) {
    data.loans = [{ equipmentId: id, status }]
    assert.doesNotMatch(render(archived), /Restore unit/)
  }
  data.loans = []
  data.issues = [{ equipmentId: id, status: 'open' }]
  assert.doesNotMatch(render(archived), /Restore unit/)
  data.issues = []
  await api.updateEquipment(id, 'restore')
  assert.deepEqual(calls.at(-1).args, { p_action: 'restore unit', p_id: id, p_values: {} })
  const restored = { ...archived, status: 'inspection', inspected: false, cleaned: false }
  assert.match(render(restored), />Inspect</)
  assert.doesNotMatch(render(restored), /Restore unit|Mark cleaned|Publish/)
  assert.match(render({ ...restored, inspected: true }), /Mark cleaned/)
  assert.match(render({ ...restored, inspected: true, cleaned: true }), /Publish/)
})

test('migration contracts keep table writes private and lock before the booking checks', () => {
  const read = file => fs.readFileSync('supabase/migrations/' + file + '.sql', 'utf8')
  const records = read('006_lending_records')
  const actions = read('007_lending_actions')
  for (const sql of [records, actions]) {
    assert.doesNotMatch(sql, /grant\s+(insert|update|delete|all)|disable row level security/i)
    for (const fn of sql.split(/create function /i).slice(1)) {
      const name = fn.split('(')[0]
      assert.match(fn, /set search_path = ''/)
      assert(sql.split(/revoke all on function/i).slice(1).some(block => block.split(';')[0].includes(name + '(')), name)
    }
  }
  assert.match(actions, /if not public\.equipment_available\(unit\.id, starts, ends\)/)
  assert.match(actions, /if req\.user_id = auth\.uid\(\)/)
  assert.match(actions, /starts <= l\.return_date and ends >= l\.pickup_date/)
  assert.match(actions, /l\.status = 'active' and l\.return_date < current_date/)
  assert.match(actions, /where r\.id = p_id[^;]*for update of e;/)
  assert.match(read('002_constraints_indexes'), /no_overlapping_live_loans exclude using gist/)
})
