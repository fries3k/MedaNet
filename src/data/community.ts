import type { CommunityPost, CommunityTopic } from '../types/community'
import { supabase } from '../lib/supabase'

export const topics: CommunityTopic[] = ['Borrowing tips', 'Caregiving', 'Equipment advice', 'Donating', 'General']

// The original four discussions were displayed in this order, regardless
// of their fictional dates. Real submissions appear above them, newest first.
const seedOrder = ['p1', 'p2', 'p3', 'p4']

export async function loadPosts(id?: string, signal?: AbortSignal) {
  // Use the existing foreign key to read replies with their post. Only
  // request columns granted to visitors. Aliases match our React types.
  const query = supabase.from('community_posts')
    .select(`
      id, title, topic, author:author_name, date:created_at, body, reported,
      comments:community_comments(id, author:author_name, date:created_at, text)
    `)
    .order('created_at', { ascending: false }).order('id')
    .order('created_at', { referencedTable: 'comments' })
    .order('id', { referencedTable: 'comments' })
  if (id !== undefined) query.eq('id', id)
  if (signal) query.abortSignal(signal)
  const { data, error } = await query.returns<CommunityPost[]>()
  if (error || !Array.isArray(data)) throw new Error('Community posts could not be loaded.')
  return data.sort((a, b) => seedOrder.indexOf(a.id) - seedOrder.indexOf(b.id))
}

type CommunityAction = 'create_community_post' | 'create_community_comment' | 'report_community_post'

async function save(action: CommunityAction, values: Record<string, string>) {
  const { error } = await supabase.rpc(action, values)
  if (!error) return
  if (error.code === 'P0001' || error.code === '42501') throw new Error(error.message)
  throw new Error('Could not confirm this change. Reload the discussion before trying again.')
}

export function createPost(form: Pick<CommunityPost, 'topic' | 'title' | 'body'>) {
  return save('create_community_post', {
    p_topic: form.topic, p_title: form.title.trim(), p_body: form.body.trim(),
  })
}

export function createComment(postId: string, text: string) {
  return save('create_community_comment', { p_post_id: postId, p_text: text.trim() })
}

export function reportPost(postId: string) {
  return save('report_community_post', { p_post_id: postId })
}

export function formatDate(isoDate: string) {
  return new Date(isoDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
