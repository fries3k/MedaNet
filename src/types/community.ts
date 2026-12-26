export type CommunityTopic = 'Borrowing tips' | 'Caregiving' | 'Equipment advice' | 'Donating' | 'General'

export type CommunityComment = {
  id: string
  author: string
  date: string
  text: string
}

export type CommunityPost = {
  id: string
  title: string
  topic: CommunityTopic
  author: string
  date: string
  body: string
  reported: boolean
  comments: CommunityComment[]
}
