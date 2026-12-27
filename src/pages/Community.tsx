import type { ChangeEvent, FormEvent, ReactNode } from 'react'
import type { CommunityPost } from '../types/community'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import { topics, loadPosts, createPost, createComment, reportPost, formatDate } from '../data/community'
import PublicStatus from '../components/PublicStatus'
import { useAccounts } from '../components/Accounts'

import './Community.css'

const emptyForm = { topic: topics[0], title: '', body: '' }
const postsPerPage = 6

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

function PostPanel({ children }: { children: ReactNode }) {
  const { hash } = useLocation()
  const [expanded, setExpanded] = useState(hash === '#new-post')
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (hash === '#new-post') setExpanded(true)
  }, [hash])

  useEffect(() => {
    const element = panel.current
    if (!element) return
    // Recheck when the textarea is resized or a validation message appears.
    function checkFit() {
      if (!element) return
      const top = parseFloat(getComputedStyle(element).top)
      element.classList.toggle('fits', element.offsetHeight + top + 16 <= window.innerHeight)
    }
    const observer = new ResizeObserver(checkFit)
    observer.observe(element)
    window.addEventListener('resize', checkFit)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', checkFit)
    }
  }, [])

  return (
    <div className="post-panel" ref={panel}>
      <PageSection id="new-post" title="Start a discussion">
        <button className="post-toggle" type="button" aria-expanded={expanded}
          aria-controls="post-fields" onClick={() => setExpanded(!expanded)}>
          Start a discussion
        </button>
        <div id="post-fields" className={expanded ? 'expanded' : ''}>{children}</div>
      </PageSection>
    </div>
  )
}

export default function Community() {
  const { user } = useAccounts()
  const { posts, error, status, message, setMessage, saving, submit } = useCommunity()
  const [topic, setTopic] = useState('all')
  const [from, setFrom] = useState('')
  const [until, setUntil] = useState('')
  const [order, setOrder] = useState('newest')
  const [page, setPage] = useState(1)
  const [form, setForm] = useState(emptyForm)

  if (!posts || error) return status
  // Use local dates to match the day shown on each discussion.
  const start = from ? Date.parse(from + 'T00:00:00') : -Infinity
  const end = until ? Date.parse(until + 'T23:59:59.999') : Infinity
  const shown = posts.filter(post => {
    const date = Date.parse(post.date)
    return (topic === 'all' || post.topic === topic) && date >= start && date <= end
  }).sort((a, b) => {
    const difference = Date.parse(a.date) - Date.parse(b.date)
    return order === 'newest' ? -difference : difference
  })
  const pageCount = Math.ceil(shown.length / postsPerPage)
  const currentPage = Math.min(page, pageCount || 1)
  const offset = (currentPage - 1) * postsPerPage
  const visiblePosts = shown.slice(offset, offset + postsPerPage)

  function changePage(number: number) {
    setPage(number)
    document.getElementById('discussions')?.scrollIntoView()
  }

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

    if (await submit(() => createPost(form), 'Your post has been published.')) {
      setForm(emptyForm)
      setPage(1)
    }
  }

  return (
    <PageLayout title="Community">
      <p>Share experiences, ask questions and support other families and caregivers.</p>

      <div className="community-board">
        <PostPanel>
          {!user ? <Link className="text-link" to="/sign-in" state={{ from: '/community#new-post' }}>Sign in to post</Link> :
          <form className="community-form" onSubmit={handleSubmit}>
            <p>Posting as <strong>{user.name}</strong></p>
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
        </PostPanel>

        <PageSection id="discussions" title={`Discussions (${shown.length})`}>
          <div className="topic-filters" role="group" aria-label="Filter by topic">
            {['all', ...topics].map(name => (
              <button key={name} type="button" aria-pressed={topic === name} onClick={() => {
                setTopic(name)
                setPage(1)
              }}>
                {name === 'all' ? 'All topics' : name}
              </button>
            ))}
          </div>
          <div className="discussion-dates" onChange={() => setPage(1)}>
            <label>Sort by
              <select value={order} onChange={event => setOrder(event.target.value)}>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </label>
            <label>From
              <input type="date" value={from} max={until} onChange={event => setFrom(event.target.value)} />
            </label>
            <label>To
              <input type="date" value={until} min={from} onChange={event => setUntil(event.target.value)} />
            </label>
            {(from || until) && <button type="button" className="text-link" onClick={() => {
              setFrom('')
              setUntil('')
              setPage(1)
            }}>Clear dates</button>}
          </div>
          {start > end ? (
            <p role="alert">Choose an end date on or after the start date.</p>
          ) : shown.length === 0 && (from || until) ? (
            <p>No discussions match these dates and topic.</p>
          ) : shown.length === 0 ? (
            <p>No posts in this topic yet. Be the first to start a discussion!</p>
          ) : (
            <ul className="post-list">
              {visiblePosts.map(post => (
                <li key={post.id} className="post-item">
                  <span className="post-topic">{post.topic}</span>
                  <h3><Link to={`/community/${post.id}`}>{post.title}</Link></h3>
                  <div className="post-meta">
                    <strong>{post.author}</strong>
                    <time dateTime={post.date}>{formatDate(post.date)}</time>
                    <span>{post.comments.length} {post.comments.length === 1 ? 'comment' : 'comments'}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {pageCount > 1 && (
            <nav className="discussion-pages" aria-label="Discussion pages">
              <button type="button" disabled={currentPage === 1} onClick={() => changePage(currentPage - 1)}>Previous</button>
              {Array.from({ length: pageCount }, (_, index) => index + 1).map(number => (
                <button key={number} type="button" aria-current={number === currentPage ? 'page' : undefined}
                  onClick={() => changePage(number)}>{number}</button>
              ))}
              <button type="button" disabled={currentPage === pageCount} onClick={() => changePage(currentPage + 1)}>Next</button>
            </nav>
          )}
        </PageSection>
      </div>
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
