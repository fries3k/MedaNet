import type { Offer } from '../types/lending'
import { supabase } from '../lib/supabase'
export const photoBucket = 'offer-photos'

async function downloadPhoto(path: string) {
  const { data, error } = await supabase.storage.from(photoBucket).download(path)
  if (error || !data) throw new Error('Could not load the photograph.')
  return data
}

// Draw only pixels into a fresh JPEG. Never copy EXIF, location, filenames
// or other original metadata. Reduce dimensions until it fits the bucket.
async function catalogCopy(original: Blob) {
  const image = await createImageBitmap(original)
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not prepare the photograph.')
    for (const limit of [1600, 1200, 900, 650, 450, 300]) {
      const scale = Math.min(1, limit / Math.max(image.width, image.height))
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      context.fillStyle = 'white'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const copy = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85))
      if (copy && copy.size <= 204800 && copy.type === 'image/jpeg') return copy
    }
    throw new Error('Could not prepare a catalogue photo under 200 KB.')
  } finally {
    image.close()
  }
}

export async function uploadCatalogCopy(file: Blob, folder: string) {
  if (!file.size || file.size > 204800 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPG, PNG or WebP up to 200 KB.')
  }
  const copy = await catalogCopy(file)
  const path = 'catalog/' + folder + '/' + crypto.randomUUID() + '.jpg'
  const upload = await supabase.storage.from(photoBucket).upload(path, copy, { cacheControl: '0', upsert: false })
  if (upload.error) throw new Error('Could not upload the catalogue photo. Please try again.')
  return path
}

// Only 011 records can have permission without a prepared copy. Avoid
// concurrent uploads from repeated refreshes of the same dashboard.
const preparing = new Set<string>()
export async function prepareLegacyPhoto(offer: Offer) {
  if (!offer.photoEligible || !offer.photo || !offer.photoConsent || offer.photoApproved || preparing.has(offer.id)) return
  preparing.add(offer.id)
  try {
    const path = await uploadCatalogCopy(await downloadPhoto(offer.photo), offer.photoConsent)
    const { error } = await supabase.rpc('offer_photo_action', {
      p_id: offer.id, p_action: 'approve', p_path: path,
    })
    if (error) throw new Error('Could not prepare the catalogue photo.')
  } finally {
    preparing.delete(offer.id)
  }
}
