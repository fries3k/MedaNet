import { getAccount } from './session'

export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

export function getPartners() {
  return getAccount().partners
}

export function getCurrentUser() {
  return getAccount().user
}
