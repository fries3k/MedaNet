import { useState } from 'react'
import { Link, useParams } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import { topics, loadPosts, savePosts, formatDate } from '../data/community'

const emptyForm = { author: '', topic: topics[0], title: '', body: '' }

export default function Community() {
  const [posts, setPosts] = useState(loadPosts)
  const [topic, setTopic] = useState('all')
  const [form, setForm] = useState(emptyForm)
  const [message, setMessage] = useState('')

  const shown = topic === 'all' ? posts : posts.filter((post) => post.topic === topic)

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (!form.author.trim() || !form.title.trim() || !form.body.trim()) {
      setMessage('Please fill in your name, a title and your message.')
      return
    }

    const newPost = {
      id: `p${Date.now()}`,
      title: form.title.trim(),
      topic: form.topic,
      author: form.author.trim(),
      body: form.body.trim(),
      date: new Date().toISOString(),
      reported: false,
      comments: [],
    }

    const updated = [newPost, ...posts]
    setPosts(updated)
    savePosts(updated)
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
        <form className="community-form" onSubmit={handleSubmit}>
          <label>
            Your name
            <input name="author" value={form.author} onChange={updateField} />
          </label>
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
            <textarea name="body" rows="5" value={form.body} onChange={updateField} />
          </label>
          <p className="form-note">Please don't share personal health details, addresses or phone numbers in public posts.</p>
          {message && <p role="status">{message}</p>}
          <button type="submit">Publish post</button>
        </form>
      </PageSection>
    </PageLayout>
  )
}

export function DiscussionThread() {
  const { id } = useParams()
  const [posts, setPosts] = useState(loadPosts)
  const [author, setAuthor] = useState('')
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')

  const post = posts.find((item) => item.id === id)

  if (!post) {
    return (
      <PageLayout title="Discussion not found">
        <p>This discussion may have been removed.</p>
        <Link className="text-link" to="/community">Back to community</Link>
      </PageLayout>
    )
  }

  function updatePost(changes) {
    const updated = posts.map((item) => (item.id === post.id ? { ...item, ...changes } : item))
    setPosts(updated)
    savePosts(updated)
  }

  function handleComment(event) {
    event.preventDefault()
    if (!author.trim() || !text.trim()) {
      setMessage('Please write your name and a comment.')
      return
    }
    const newComment = { id: `c${Date.now()}`, author: author.trim(), text: text.trim(), date: new Date().toISOString() }
    updatePost({ comments: [...post.comments, newComment] })
    setAuthor('')
    setText('')
    setMessage('Your comment has been added.')
  }

  return (
    <PageLayout title={post.title}>
      <p className="post-meta">{post.topic} · {post.author} · {formatDate(post.date)}</p>
      <p>{post.body}</p>

      {post.reported ? (
        <p role="status" className="form-note">Thank you. This post has been reported and will be reviewed by the MedaNet team.</p>
      ) : (
        <button type="button" className="link-button" onClick={() => updatePost({ reported: true })}>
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

        <form className="community-form" onSubmit={handleComment}>
          <label>
            Your name
            <input value={author} onChange={(event) => setAuthor(event.target.value)} />
          </label>
          <label>
            Comment
            <textarea rows="4" value={text} onChange={(event) => setText(event.target.value)} />
          </label>
          {message && <p role="status">{message}</p>}
          <button type="submit">Add comment</button>
        </form>
      </PageSection>

      <Link className="text-link" to="/community">← Back to community</Link>
    </PageLayout>
  )
}