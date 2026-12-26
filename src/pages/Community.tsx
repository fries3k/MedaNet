import type { ChangeEvent, FormEvent } from 'react'
import type { CommunityPost } from '../types/community'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import { topics, loadPosts, createPost, createComment, reportPost, formatDate } from '../data/community'
import PublicStatus from '../components/PublicStatus'
import { useAccounts } from '../components/Accounts'

const emptyForm = { topic: topics[0], title: '', body: '' }

// Share loading, retry and submission handling between the list and a thread.
function useCommunity(id?: string) {
  const [posts, setPosts] = useState<CommunityPost[]>()
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const busy = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    async function read() {
      try {
        const data = await loadPosts(id, controller.signal)
        if (!controller.signal.aborted) {
          setPosts(data)
          busy.current = false
          setSaving(false)
        }
      } catch {
        if (!controller.signal.aborted) {
          setPosts(undefined)
          setError('Community posts could not be loaded.')
        }
      }
    }
    void read()
    return () => controller.abort()
  }, [id, version])

  function reload() {
    setError('')
    setVersion(previous => previous + 1)
  }

  async function submit(action: () => Promise<void>, success: string) {
    if (busy.current) return false
    busy.current = true
    setSaving(true)
    setMessage('')
    try {
      await action()
      setMessage(success)
      // Keep the form disabled until the confirmed data arrives.
      reload()
      return true
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Could not save this change.')
      busy.current = false
      setSaving(false)
      return false
    }
  }

  const status = <PageLayout title="Community">
    <PublicStatus loading="Loading discussions…" error={error} retry={reload} />
  </PageLayout>
  return { posts, error, status, message, setMessage, saving, submit }
}

export default function Community() {
  const { user } = useAccounts()
  const { posts, error, status, message, setMessage, saving, submit } = useCommunity()
  const [topic, setTopic] = useState('all')
  const [form, setForm] = useState(emptyForm)

  if (!posts || error) return status
  const shown = topic === 'all' ? posts : posts.filter((post) => post.topic === topic)

  function updateField(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const { name, value } = event.target
    if (name === 'topic') {
      const topic = topics.find(option => option === value)
      if (topic) setForm(previous => ({ ...previous, topic }))
    } else if (name === 'title' || name === 'body') {
      setForm(previous => ({ ...previous, [name]: value }))
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!posts) return
    if (!user || !form.title.trim() || !form.body.trim()) {
      setMessage('Please fill in a title and your message.')
      return
    }

    if (await submit(() => createPost(form), 'Your post has been published.')) setForm(emptyForm)
  }

  return (
    <PageLayout title="Community">
      <p>Share experiences, ask questions and support other families and caregivers.</p>

      <label className="faq-search">
        <span>Topic</span>
        <select value={topic} onChange={(event) => setTopic(event.target.value)}>
          <option value="all">All topics</option>
          {topics.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>

      <PageSection id="discussions" title={`Discussions (${shown.length})`}>
        {shown.length === 0 ? (
          <p>No posts in this topic yet. Be the first to start a discussion!</p>
        ) : (
          <ul className="post-list">
            {shown.map((post) => (
              <li key={post.id} className="post-item">
                <p className="partner-city">{post.topic}</p>
                <h3><Link className="text-link" to={`/community/${post.id}`}>{post.title}</Link></h3>
                <p className="post-meta">
                  {post.author} · {formatDate(post.date)} · {post.comments.length} {post.comments.length === 1 ? 'comment' : 'comments'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </PageSection>

      <PageSection id="new-post" title="Start a discussion">
        {!user ? <Link className="text-link" to="/sign-in" state={{ from: '/community#new-post' }}>Sign in to post</Link> :
        <form className="community-form" onSubmit={handleSubmit}>
          <p>Posting as {user.name}</p>
          <label>
            Topic
            <select name="topic" value={form.topic} disabled={saving} onChange={updateField}>
              {topics.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <label>
            Title
            <input name="title" value={form.title} disabled={saving} onChange={updateField} />
          </label>
          <label>
            Message
            <textarea name="body" rows={5} value={form.body} disabled={saving} onChange={updateField} />
          </label>
          <p className="form-note">Please don't share personal health details, addresses or phone numbers in public posts.</p>
          {message && <p role="status">{message}</p>}
          <button type="submit" disabled={saving}>Publish post</button>
        </form>}
      </PageSection>
    </PageLayout>
  )
}

export function DiscussionThread() {
  const { id } = useParams()
  return <Thread key={id} id={id ?? ''} />
}

function Thread({ id }: { id: string }) {
  const { posts, error, status, message, setMessage, saving, submit } = useCommunity(id)
  const { user } = useAccounts()
  const [text, setText] = useState('')

  if (!posts || error) return status
  const post = posts.find((item) => item.id === id)

  if (!post) {
    return (
      <PageLayout title="Discussion not found">
        <p>This discussion may have been removed.</p>
        <Link className="text-link" to="/community">Back to community</Link>
      </PageLayout>
    )
  }

  async function handleComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!post) return
    if (!user || !text.trim()) {
      setMessage('Please write a comment.')
      return
    }
    if (await submit(() => createComment(post.id, text), 'Your comment has been added.')) setText('')
  }

  return (
    <PageLayout title={post.title}>
      <p className="post-meta">{post.topic} · {post.author} · {formatDate(post.date)}</p>
      <p>{post.body}</p>

      {post.reported ? (
        <p role="status" className="form-note">Thank you. This post has been reported and will be reviewed by the MedaNet team.</p>
      ) : user && (
        <button type="button" className="link-button" disabled={saving} onClick={() => void submit(() => reportPost(post.id), '')}>
          Report this post
        </button>
      )}

      <PageSection id="comments" title={`Comments (${post.comments.length})`}>
        {post.comments.length === 0 ? (
          <p>No comments yet. Share your experience!</p>
        ) : (
          <ul className="post-list">
            {post.comments.map((comment) => (
              <li key={comment.id} className="post-item">
                <p className="post-meta">{comment.author} · {formatDate(comment.date)}</p>
                <p>{comment.text}</p>
              </li>
            ))}
          </ul>
        )}

        {!user ? <Link className="text-link" to="/sign-in" state={{ from: `/community/${id}` }}>Sign in to comment or report</Link> :
        <form className="community-form" onSubmit={handleComment}>
          <p>Commenting as {user.name}</p>
          <label>
            Comment
            <textarea rows={4} disabled={saving} value={text} onChange={(event) => setText(event.target.value)} />
          </label>
          {message && <p role="status">{message}</p>}
          <button type="submit" disabled={saving}>Add comment</button>
        </form>}
      </PageSection>

      <Link className="text-link" to="/community">← Back to community</Link>
    </PageLayout>
  )
}
