import { catalogRelease } from './catalogRelease.js'
import { mergeCatalog } from './accountSeed.js'
import { readData, updateData } from './store.js'

// Run once on startup. Never reset or replace saved requests or loan records.
export function setupEquipmentCatalog() {
  const data = readData()
  if ((data.catalogVersion || 0) >= catalogRelease.version) return

  updateData(currentData => {
    mergeCatalog(currentData, catalogRelease)
  }, false)
}