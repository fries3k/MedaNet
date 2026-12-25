// Developer console only. This module is never imported by the public interface.
import { check, findById, getPartners, readData, updateData } from './store'
import { organizationName } from './accounts'
import { day } from './dates'

export function pending() {
  return readData().applications.filter(item => item.status === 'pending')
}

export function review(id: string, decision: 'approved' | 'declined', reason = '') {
  check(import.meta.env.DEV, 'Use the local development server to review applications.')
  return updateData(data => {
    const application = findById(data.applications, id)
    const user = findById(data.users, application.userId)
    check(application.status === 'pending' && !user.partnerId, 'This application has already been reviewed.')
    check(['approved', 'declined'].includes(decision), 'Choose approved or declined.')
    if (decision === 'approved') {
      const name = organizationName(application.profile.name)
      check(!getPartners(data).some(p => organizationName(p.name) === name), 'Organization already exists.')
      const partnerId = 'org-' + crypto.randomUUID()
      data.organizations[partnerId] = { ...application.profile, id: partnerId }
      user.partnerId = partnerId
      application.partnerId = partnerId
    } else {
      check(reason.trim(), 'Give a reason for declining.')
    }
    Object.assign(application, { status: decision, reason: reason.trim(), reviewed: day() })
    return application
  }, false)
}
