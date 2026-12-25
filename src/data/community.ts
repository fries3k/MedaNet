import type { CommunityPost, CommunityTopic } from '../types/community'
import { getCurrentUser } from './store'

const STORAGE_KEY = 'medanet-community-posts'

export const topics: CommunityTopic[] = ['Borrowing tips', 'Caregiving', 'Equipment advice', 'Donating', 'General']

const seedPosts: CommunityPost[] = [
  {
    id: 'p1',
    title: 'Tips for picking up a wheelchair in winter',
    topic: 'Borrowing tips',
    author: 'Amina H.',
    date: '2026-12-02T10:00:00',
    body: 'We borrowed a wheelchair for my grandmother last week. Bring a blanket for the ride home and check the brakes together with the partner staff before you leave. They were very helpful!',
    reported: false,
    comments: [
      { id: 'c1', author: 'Emir K.', date: '2026-12-03T09:15:00', text: 'Great tip about the brakes, thank you!' },
    ],
  },
  {
    id: 'p2',
    title: 'How do you manage caregiving and work?',
    topic: 'Caregiving',
    author: 'Lejla B.',
    date: '2026-12-05T18:30:00',
    body: 'My father is recovering from surgery and I am trying to balance it with my job. How do others organize their week?',
    reported: false,
    comments: [
      { id: 'c2', author: 'Haris M.', date: '2026-12-06T08:40:00', text: 'A shared family calendar helped us a lot. Everyone knows who is with him on which day.' },
      { id: 'c3', author: 'Amina H.', date: '2026-12-06T12:05:00', text: 'Do not forget to rest too. Ask neighbours for small help, people are often happy to help.' },
    ],
  },
  {
    id: 'p3',
    title: 'Walker or crutches after a knee operation?',
    topic: 'Equipment advice',
    author: 'Nedim S.',
    date: '2026-12-08T14:20:00',
    body: 'My doctor said I can use either for the first weeks. What was easier for you at home with stairs?',
    reported: false,
    comments: [],
  },
  {
    id: 'p4',
    title: 'Donated my mother\'s shower chair',
    topic: 'Donating',
    author: 'Sara D.',
    date: '2026-12-10T11:00:00',
    body: 'We no longer needed it, so I offered it to a partner in Mostar. The process was simple and it is nice to know someone else will use it.',
    reported: false,
    comments: [
      { id: 'c4', author: 'Lejla B.', date: '2026-12-10T16:45:00', text: 'That is so kind, thank you for sharing!' },
    ],
  },
]

function isPost(post: unknown): post is CommunityPost {
  return typeof post === 'object' && post !== null && 'id' in post && !!post.id &&
    'comments' in post && Array.isArray(post.comments)
}

export function loadPosts(): CommunityPost[] | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    const posts: unknown = saved === null ? seedPosts : JSON.parse(saved)
    if (!Array.isArray(posts) || !posts.every(isPost)) return null
    return posts
  } catch {
    return null
  }
}

export function savePosts(posts: CommunityPost[], previous: CommunityPost[], authorId: string | undefined) {
  if (!authorId || getCurrentUser()?.id !== authorId) throw new Error('Please sign in again.')
  if (JSON.stringify(loadPosts()) !== JSON.stringify(previous)) throw new Error('Posts have changed. Reload before saving.')
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(posts))
  } catch {
    throw new Error('Could not save the post. Check browser storage and try again.')
  }
}

export function formatDate(isoDate: string) {
  return new Date(isoDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
