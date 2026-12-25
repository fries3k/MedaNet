import type { ChangeEvent, FormEvent } from 'react'
import type { CommunityPost } from '../types/community'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import { topics, loadPosts, savePosts, formatDate } from '../data/community'
import { useAccounts } from '../components/Accounts'

const emptyForm = { topic: topics[0], title: '', body: '' }
const loadError = <p className="wrap" role="alert">Community posts could not be read. Check the saved data before continuing.</p>

export default function Community() {
  const { user } = useAccounts()
  const [posts, setPosts] = useState(loadPosts)
  const [topic, setTopic] = useState('all')
  const [form, setForm] = useState(emptyForm)
  const [message, setMessage] = useState('')

  if (!posts) return loadError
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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!posts) return
    if (!user || !form.title.trim() || !form.body.trim()) {
      setMessage('Please fill in a title and your message.')
      return
    }

    const newPost: CommunityPost = {
      id: `p${Date.now()}`,
      title: form.title.trim(),
      topic: form.topic,
      author: user.name,
      authorId: user.id,
      body: form.body.trim(),
      date: new Date().toISOString(),
      reported: false,
      comments: [],
    }

    const updated = [newPost, ...posts]
    try {
      savePosts(updated, posts, user.id)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error))
      return
    }
    setPosts(updated)
    setForm(emptyForm)
    setMessage('Your post has been published.')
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
            <select name="topic" value={form.topic} onChange={updateField}>
              {topics.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <label>
            Title
            <input name="title" value={form.title} onChange={updateField} />
          </label>
          <label>
            Message
            <textarea name="body" rows={5} value={form.body} onChange={updateField} />
          </label>
          <p className="form-note">Please don't share personal health details, addresses or phone numbers in public posts.</p>
          {message && <p role="status">{message}</p>}
          <button type="submit">Publish post</button>
        </form>}
      </PageSection>
    </PageLayout>
  )
}

export function DiscussionThread() {
  const { id } = useParams()
  const [posts, setPosts] = useState(loadPosts)
  const { user } = useAccounts()
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')

  if (!posts) return loadError
  const post = posts.find((item) => item.id === id)

  if (!post) {
    return (
      <PageLayout title="Discussion not found">
        <p>This discussion may have been removed.</p>
        <Link className="text-link" to="/community">Back to community</Link>
      </PageLayout>
    )
  }

  function updatePost(changes: Partial<CommunityPost>) {
    if (!posts || !post) return false
    const updated = posts.map((item) => (item.id === post.id ? { ...item, ...changes } : item))
    try {
      savePosts(updated, posts, user?.id)
      setPosts(updated)
      return true
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error))
      return false
    }
  }

  function handleComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!post) return
    if (!user || !text.trim()) {
      setMessage('Please write a comment.')
      return
    }
    const newComment = { id: `c${Date.now()}`, author: user.name, authorId: user.id, text: text.trim(), date: new Date().toISOString() }
    if (!updatePost({ comments: [...post.comments, newComment] })) return
    setText('')
    setMessage('Your comment has been added.')
  }

  return (
    <PageLayout title={post.title}>
      <p className="post-meta">{post.topic} · {post.author} · {formatDate(post.date)}</p>
      <p>{post.body}</p>

      {post.reported ? (
        <p role="status" className="form-note">Thank you. This post has been reported and will be reviewed by the MedaNet team.</p>
      ) : user && (
        <button type="button" className="link-button" onClick={() => updatePost({
          reported: true, reportedBy: user.id, reporterName: user.name, reportedAt: new Date().toISOString(),
        })}>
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
            <textarea rows={4} value={text} onChange={(event) => setText(event.target.value)} />
          </label>
          {message && <p role="status">{message}</p>}
          <button type="submit">Add comment</button>
        </form>}
      </PageSection>

      <Link className="text-link" to="/community">← Back to community</Link>
    </PageLayout>
  )
}
