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
  today: form.pickupDate, issues: [], loans: [], offers: [],
  requests: [{ ...form, id: 'request', partnerId: partner.id, userId: user.id, status: 'pending', unitName: 'Manual Wheelchair' }],
  equipment: [{ id, partnerId: partner.id, name: 'Manual Wheelchair', source: 'stock', status: 'available' }],
}
const calls = []
let failure
const supabase = createClient('https://offline.invalid', 'test-only', {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: async (url, options) => {
    const action = new URL(url).pathname.split('/').pop()
    if (new URL(url).pathname.startsWith('/storage/v1/object/offer-photos/')) {
      if (options.method === 'GET') {
        calls.push({ action: 'download', path: new URL(url).pathname })
        return new Response(new Blob(['private EXIF'], { type: 'image/png' }))
      }
      calls.push({ action: 'upload', path: new URL(url).pathname, body: options.body })
      return failure ? Response.json(failure, { status: 403 }) : Response.json({ Key: action })
    }
    const args = JSON.parse(options.body)
    calls.push({ action, args })
    if (failure) return Response.json(failure, { status: 403 })
    if (action === 'lending_records') return Response.json(data)
    if (action === 'catalog_with_images') return Response.json([{
      id, partner_id: partner.id, name: 'Manual Wheelchair', photo: null,
      ...(args.p_equipment_id === 'U-reclining' && {
        id: 'U-reclining', name: 'Reclining Wheelchair', photo: 'published/approved.jpg',
      }),
      ...(args.p_equipment_id === 'U-crutches' && {
        id: 'U-crutches', name: 'Hands-Free Crutches', photo: 'published/crutches.jpg',
      }),
      ...(args.p_equipment_id === 'U-private' && { photo: 'catalog/private/old.jpg' }),
      checked_on: data.today, availability: 'Available today', accepts_requests: true,
    }])
    if (action === 'equipment_available') return Response.json(true)
    if (['lending_action','offer_action','offer_photo_action'].includes(action)) return new Response(null, { status: 204 })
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

test('missed pickups become history and release inventory, overdue active loans stay committed', () => {
  const { loanStatus, hasCommitment } = load('src/data/availability')
  const { default: Inventory } = load('src/pages/dashboard/Inventory')
  const unit = data.equipment[0]
  const loan = { id: 'missed', partnerId: partner.id, requestId: 'request', equipmentId: id,
    pickupDate: '2026-12-25', returnDate: data.today, status: 'reserved', extensions: [] }
  const inventory = () => renderToStaticMarkup(h(Inventory, { row: unit, status: unit.status }))
  const render = (name, url) => renderToStaticMarkup(h(MemoryRouter, { initialEntries: [url] }, h(load(name).default)))
  const previous = data.loans
  try {
    data.loans = [loan]
    assert.equal(loanStatus(loan, data.today), 'reserved')
    assert.equal(hasCommitment(data, unit), true)
    assert.doesNotMatch(inventory(), /Archive unit/)
    loan.returnDate = '2026-12-26'
    assert.equal(loanStatus(loan, data.today), 'missed pickup')
    assert.equal(hasCommitment(data, unit), false)
    assert.match(inventory(), /Archive unit/)
    assert.match(render('src/pages/MyActivity', '/account/activity'), /No current requests or loans/)
    const dashboard = render('src/pages/PartnerDashboard', '/partner/dashboard?tab=loans')
    assert.match(dashboard, /missed pickup/)
    assert.doesNotMatch(dashboard, /Record pickup/)
    loan.status = 'active'
    assert.equal(loanStatus(loan, data.today), 'overdue')
    assert.equal(hasCommitment(data, unit), true)
    assert.doesNotMatch(inventory(), /Archive unit/)
  } finally {
    data.loans = previous
  }
})

test('recall allows preparation only for a remaining reservation within the owner window', () => {
  const { canPrepareUnit } = load('src/data/availability')
  const { default: Inventory } = load('src/pages/dashboard/Inventory')
  const unit = { ...data.equipment[0], source: 'temporary', status: 'hold', recalled: true,
    availableFrom: '2026-12-20', latestReturn: '2027-01-03' }
  const reservation = { equipmentId: id, status: 'reserved', pickupDate: '2026-12-28', returnDate: unit.latestReturn }
  const permitted = loans => canPrepareUnit({ ...data, loans }, unit)
  assert.equal(permitted([]), false)
  assert.equal(permitted([{ ...reservation, pickupDate: '2026-12-23', returnDate: '2026-12-26' }]), false)
  assert.equal(permitted([{ ...reservation, returnDate: '2027-01-04' }]), false)
  assert.equal(permitted([{ ...reservation, equipmentId: 'other' }]), false)
  assert.equal(permitted([reservation, { equipmentId: id, status: 'active' }]), false)
  assert.equal(canPrepareUnit({ ...data, loans: [reservation], issues: [{ equipmentId: id, status: 'open' }] }, unit), false)
  const previous = data.loans
  try {
    data.loans = [{ equipmentId: id, status: 'returned' }, reservation]
    const render = () => renderToStaticMarkup(h(Inventory, { row: unit, status: 'recall requested' }))
    assert.match(render(), />Inspect</)
    unit.inspected = true
    assert.match(render(), /Mark cleaned/)
    unit.cleaned = true
    assert.match(render(), />Publish</)
    assert.match(render(), /New reservations paused/)
  } finally {
    data.loans = previous
  }
})

test('017 preserves historical loans, security boundaries and the recall booking restriction', () => {
  const sql = fs.readFileSync('supabase/migrations/017_reservation_cleanup.sql', 'utf8')
  assert.match(sql, /l.status = 'active' or \(l.status = 'reserved'\s+and l.return_date >= .*Europe\/Sarajevo/)
  assert.match(sql, /unit.recalled and not exists[\s\S]*l.status = 'reserved'[\s\S]*l.return_date between current_date and unit.latest_return/)
  assert.match(sql, /not v.recalled[\s\S]*s.ready, s.today[\s\S]*s.ready and p_pickup/)
  assert.doesNotMatch(sql, /update public.loans|delete from|set recalled|\bgrant\b|\brevoke\b/i)
})

test('catalogue keeps the bundled wheelchair ID and availability', async () => {
  const [item] = await catalog.loadCatalog(id, partner.id)
  assert.equal(item.id, id)
  assert.equal(item.photo, undefined)
  assert.equal(item.partnerId, partner.id)
  assert(item.availability.availableToday && item.acceptsRequests)
  assert.deepEqual(calls.at(-1).args, { p_equipment_id: id, p_partner_id: partner.id })
})

test('donations and temporary offers use private uploads and never browser storage', async () => {
  const offers = load('src/data/offers')
  const donation = { partnerId: partner.id, type: 'donation', name: 'Frame', category: 'Walkers',
    contact: form.contact, condition: 'Good', photo: null }
  await offers.createOffer(donation)
  assert.equal(calls.at(-1).action, 'offer_action')
  assert.equal(calls.at(-1).args.p_action, 'submit')
  assert.equal(calls.at(-1).args.p_values.photoPath, undefined)
  const photo = new File(['test'], 'private-name.png', { type: 'image/png' })
  await offers.createOffer({ ...donation, type: 'temporary', availableFrom: '2027-01-01',
    ownerDeadline: '2027-01-15', collectionPlan: 'At desk', photo })
  const upload = calls.at(-2)
  const payload = calls.at(-1).args.p_values
  assert.match(payload.photoPath, /^member\/[a-f0-9-]{36}\.png$/)
  assert.equal(upload.path, '/storage/v1/object/offer-photos/' + payload.photoPath)
  assert(upload.body instanceof FormData)
  assert.equal(payload.type, 'temporary')
  assert.equal(payload.collectionPlan, 'At desk')
  assert(!('photo' in payload || 'userId' in payload))
  assert.equal(reads, 0)
})

test('upload failure prevents submission and permission errors reach the form', async () => {
  const offers = load('src/data/offers')
  const count = calls.length
  await assert.rejects(offers.createOffer({ photo: new File(['x'],'x.svg',{type:'image/svg+xml'}) }), /200 KB/)
  assert.equal(calls.length, count)
  failure = { code: '42501', message: 'Access denied.' }
  try {
    await assert.rejects(offers.createOffer({ photo: new File(['x'],'x.jpg',{type:'image/jpeg'}) }), /upload/)
    assert.equal(calls.length, count + 1)
    await assert.rejects(offers.updateOffer('foreign','accept'), /Access denied/)
  } finally { failure = undefined }
})

test('review and handover forward only the existing form values', async () => {
  const offers = load('src/data/offers')
  for (const action of ['withdraw','accept','decline','refer','handover']) {
    const changes = action === 'handover' ? { terms: true, latestReturn: '2027-01-09', ownerDeadline: '2027-01-10' } : {}
    await offers.updateOffer('O-01', action, changes)
    assert.deepEqual(calls.at(-1), { action:'offer_action', args:{ p_action:action, p_id:'O-01', p_values:changes } })
  }
  const sql = fs.readFileSync('supabase/migrations/010_contributions.sql','utf8')
  assert.match(sql, /o\.user_id = actor else o\.partner_id = org end\s+for update/)
  assert.match(sql, /last_day >= deadline/)
  assert.match(sql, /item.status <> 'accepted'/)
  assert.match(sql, /left join public.equipment e on e.offer_id = o.id/)
  assert.equal(reads, 0)
})

test('activity and dashboard preserve offer states, ownership and linked collections', () => {
  const render = (page, tab) => renderToStaticMarkup(h(MemoryRouter, { initialEntries: ['/?tab=' + tab] },
    h(load('src/pages/' + page).default)))
  const activity = () => render('MyActivity', 'contributions')
  const dashboard = () => render('PartnerDashboard', 'offers')
  const offer = { id: 'offer', status: 'pending', type: 'temporary', partnerId: partner.id,
    name: 'Demo walker', faults: '', missingParts: '', userId: user.id, contact: form.contact, photo: 'private/demo.jpg',
    ownerDeadline: '2027-02-01', availableFrom: form.pickupDate }
  data.offers = [offer]
  const original = data.equipment
  try {
    offer.photoConsent = "consent"
    assert.doesNotMatch(activity(), /Withdraw public photo permission/)
    assert.match(activity(), /Withdraw offer/)
    assert.doesNotMatch(activity(), /private\/demo.jpg/)
    assert.match(dashboard(), /Accept for inspection/)
    offer.status = 'accepted'
    assert.match(dashboard(), /Confirm handover/)
    offer.status = 'received'
    offer.equipmentId = 'U-1'
    data.equipment = [{ ...original[0], id: 'U-1', offerId: offer.id, source: 'temporary' }]
    assert.match(activity(), /Request my item back/)
    assert.match(dashboard(), /Record owner collection/)
    data.loans = [{ equipmentId: 'U-1', status: 'reserved', returnDate: data.today }]
    assert.doesNotMatch(dashboard(), /Record owner collection/)
    data.loans[0].returnDate = '2026-12-26'
    assert.match(dashboard(), /Record owner collection/)
    data.loans[0].status = 'active'
    assert.doesNotMatch(dashboard(), /Record owner collection/)
    offer.userId = 'unrelated'
    assert.doesNotMatch(activity(), /Demo walker/)
    offer.partnerId = 'other'
    assert.doesNotMatch(dashboard(), /Demo walker/)
  } finally {
    data.offers = []
    data.loans = []
    data.equipment = original
  }
})

test('catalogue approval requires consent and uploads only a bounded new copy', async () => {
  const item = { id: 'offer', photo: 'member/original.png' }
  const { prepareLegacyPhoto, uploadCatalogCopy } = load('src/data/catalogPhotos')
  const { createOffer } = load('src/data/offers')
  item.photoEligible = true
  const count = calls.length
  await prepareLegacyPhoto(item)
  assert.equal(calls.length, count)
  item.photoConsent = 'random-consent'
  let tries = 0
  global.createImageBitmap = async () => ({ width: 1200, height: 900, close() {} })
  global.document = { createElement: () => ({
    getContext: () => ({ fillRect() {}, drawImage() {} }),
    toBlob: callback => callback(new Blob([++tries === 1 ? new Uint8Array(204801) : 'pixels'], { type: 'image/jpeg' })),
  }) }
  try {
    await prepareLegacyPhoto(item)
    assert.equal(tries, 2)
    const [download, upload, approval] = calls.slice(-3)
    assert.equal(download.path, '/storage/v1/object/offer-photos/member/original.png')
    assert.match(approval.args.p_path, /^catalog\/random-consent\/[a-f0-9-]{36}\.jpg$/)
    assert.equal(upload.path, '/storage/v1/object/offer-photos/' + approval.args.p_path)
    const file = Array.from(upload.body.values()).find(v => v instanceof Blob)
    assert.equal(await file.text(), 'pixels')
    const count = calls.length
    await prepareLegacyPhoto({ ...item, photoApproved: true })
    assert.equal(calls.length, count)
    const photo = new File(['private EXIF'], 'original.png', { type: 'image/png' })
    for (const type of ['donation','temporary']) {
      await createOffer({ type, photo, sharePhoto: true })
      const [copy, original, submit] = calls.slice(-3)
      const values = submit.args.p_values
      assert.equal(values.sharePhoto, true)
      assert.match(values.catalogPhoto, /^catalog\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.jpg$/)
      assert(copy.path.endsWith(values.catalogPhoto))
      assert(original.path.endsWith(values.photoPath))
      assert.equal(await [...copy.body.values()].find(v => v instanceof Blob).text(), 'pixels')
      const before = calls.length
      await createOffer({ type, photo, sharePhoto: false })
      assert.equal(calls.length, before + 2)
      assert.equal(calls.at(-1).args.p_values.catalogPhoto, undefined)
    }
    const replacement = await uploadCatalogCopy(photo, 'partner')
    assert.match(replacement, /^catalog\/partner\//)
    await api.updateEquipment(id, 'edit', { replacement })
    assert.equal(calls.at(-1).args.p_values.replacement, replacement)
  } finally {
    delete global.document
    delete global.createImageBitmap
  }
})

test('both contribution types use submission consent and optional inventory replacement', () => {
  const sql = fs.readFileSync('supabase/migrations/012_catalog_photo_workflow.sql', 'utf8')
  assert.match(sql, /o\.status in \('received','recall requested'\)/)
  assert.match(sql, /e\.status in \('available','hold'\)/)
  assert.match(sql, /photo_consent = null, catalog_photo = null/)
  assert.match(sql, /e\.partner_id = org else o\.user_id = actor/)
  assert.match(sql, /when medanet_private.visible_photo\(o.catalog_photo\) then o.catalog_photo/)
  assert.doesNotMatch(sql, /then o\.photo_path/)
  assert.match(sql, /if v->'sharePhoto' = 'true'::jsonb/)
  assert.match(sql, /when medanet_private.visible_photo\(e.catalog_override\) then e.catalog_override/)
  assert.match(fs.readFileSync('src/pages/OfferEquipment.tsx','utf8'), /checked=\{form.sharePhoto\}/)
  assert.doesNotMatch(fs.readFileSync('src/pages/MyActivity.tsx','utf8'), /Allow public catalogue photo/)
  const render = () => renderToStaticMarkup(h(MemoryRouter, { initialEntries: ['/?tab=inventory'] },
    h(load('src/pages/PartnerDashboard').default)))
  const previous = data.equipment
  try {
    for (const type of ['donation','temporary']) {
      data.equipment = [{ ...previous[0], offerId: 'offer', source: type }]
      const offer = { id: 'offer', photo: 'private/original.jpg' }
      data.offers = [offer]
      assert.doesNotMatch(render(), /Approve catalogue photo/)
      offer.photoConsent = 'consent'
      assert.doesNotMatch(render(), /Approve catalogue photo/)
      offer.photoApproved = true
      assert.doesNotMatch(render(), /Approve catalogue photo/)
    }
  } finally {
    data.equipment = previous
    data.offers = []
  }
})

test('authorized published copies use public URLs without private downloads', async () => {
  for (const [id, filename] of [['U-reclining','approved'], ['U-crutches','crutches']]) {
    const before = calls.length
    const [unit] = await catalog.loadCatalog(id)
    assert.equal(unit.photo, 'https://offline.invalid/storage/v1/object/public/equipment-photos/published/' + filename + '.jpg')
    assert.equal(calls.length, before + 1)
  }
  const [privateRow] = await catalog.loadCatalog('U-private')
  assert.equal(privateRow.photo, undefined)
})

test('catalogue cards and details render public images and preserve existing fallbacks', async () => {
  const source = fs.readFileSync('src/components/EquipmentPhoto.tsx', 'utf8')
    .replace(/import\.meta\.glob<string>[^]*?\n\}\)/, "({'../assets/equipment/wheelchair-1.jpg':'bundled.jpg'})")
  const code = ts.transpileModule(source, { fileName: 'EquipmentPhoto.tsx', compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  } }).outputText
  const component = {}
  new Function('exports','require',code)(component, require)
  const [item] = await catalog.loadCatalog('U-crutches')
  const render = (item, large = false) => renderToStaticMarkup(h(component.default, { item, large }))
  for (const large of [true, false]) {
    const html = render(item, large)
    assert(html.includes('src="' + item.photo + '"'))
    assert.doesNotMatch(html, /offer-photos|blob:/)
  }
  assert.match(render({ id }), /src="bundled.jpg"/)
  assert.match(render({ photo: 'data:image/jpeg;base64,AAAA' }), /src="data:image\/jpeg/)
  assert.match(render({}), /Equipment photo unavailable/)
})

test('public sync uses only eligible private derivatives and removes only managed copies', () => {
  const sql = fs.readFileSync('supabase/migrations/014_public_equipment_photos.sql', 'utf8')
  assert.match(sql, /coalesce\(e.catalog_override,[^]*?when o.photo_consent is not null then o.catalog_photo/)
  assert.match(sql, /e.status in \('available','hold'\)/)
  assert.match(sql, /o.status in \('received','recall requested'\)/)
  assert.match(sql, /'destinationBucket','equipment-photos'/)
  assert.match(sql, /'DELETE', api \|\| '\/equipment-photos'/)
  assert.match(sql, /as restrictive for all to anon, authenticated/)
  assert.doesNotMatch(sql, /delete from|update storage.objects|insert into storage.objects|o\.photo_path as source_path/i)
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
    data.loans = [{ equipmentId: id, status, returnDate: data.today }]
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
