export type CommunityTopic = 'Borrowing tips' | 'Caregiving' | 'Equipment advice' | 'Donating' | 'General'

export type CommunityComment = {
  id: string
  author: string
  authorId?: string
  date: string
  text: string
}

export type CommunityPost = {
  id: string
  title: string
  topic: CommunityTopic
  author: string
  authorId?: string
  date: string
  body: string
  reported: boolean
  reportedBy?: string
  reporterName?: string
  reportedAt?: string
  comments: CommunityComment[]
}
