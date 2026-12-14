import PageLayout, { PageSection } from '../components/PageLayout'

export function DiscussionThread() {
  return (
    <PageLayout title="Discussion thread">
      <PageSection id="discussion" title="Discussion" />
      <PageSection id="replies" title="Replies" />
    </PageLayout>
  )
}

export default function Community() {
  return <PageLayout title="Community"><PageSection id="discussions" title="Discussions" /></PageLayout>
}
