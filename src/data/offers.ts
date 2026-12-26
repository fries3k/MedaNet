import type { OfferForm } from '../types/lending'
import { supabase } from '../lib/supabase'
import { photoBucket, uploadCatalogCopy } from './catalogPhotos'
import { getAccount } from './session'

export type OfferAction = 'withdraw' | 'handover' | 'accept' | 'decline' | 'refer'

type OfferChanges = {
  terms?: boolean
  ownerDeadline?: string
  latestReturn?: string
  collectionPlan?: string
  instructions?: string
  reason?: string
}

async function save(action: OfferAction | 'submit', id: string | null, values: object) {
  const { error } = await supabase.rpc('offer_action', { p_action: action, p_id: id, p_values: values })
  if (!error) return
  if (error.code === 'P0001' || error.code === '42501') throw new Error(error.message)
  throw new Error('Could not confirm this change. Check your offers before trying again.')
}

export async function createOffer({ photo, ...values }: OfferForm) {
  const { user } = getAccount()
  if (!user) throw new Error('Please sign in first.')
  let catalogPhoto: string | undefined
  let photoPath: string | undefined
  if (photo) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || !photo.size || photo.size > 204800) {
      throw new Error('Use a JPG, PNG or WebP photo up to 200 KB.')
    }
    if (values.sharePhoto) catalogPhoto = await uploadCatalogCopy(photo, crypto.randomUUID())
    const extension = photo.type === 'image/jpeg' ? 'jpg' : photo.type.slice(6)
    photoPath = user.id + '/' + crypto.randomUUID() + '.' + extension
    const { error } = await supabase.storage.from(photoBucket).upload(photoPath, photo, { upsert: false })
    if (error) throw new Error('Could not upload your photo. Please try again.')
  }
  if (getAccount().user?.id !== user.id) throw new Error('Your account changed. Please try again.')
  await save('submit', null, { ...values, photoPath, catalogPhoto })
}

export function updateOffer(id: string, action: OfferAction, values: OfferChanges = {}) {
  return save(action, id, values)
}
