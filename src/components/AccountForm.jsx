import { useRef, useState } from 'react'

// Each field describes its key, visible label, input type (or select options) and optionality.
export default function AccountForm({ fields, initial = {}, submit, onSave, onDone, success, children }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(([key, , type]) =>
    [key, initial[key] ?? (type === 'checkbox' ? false : '')])))
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)

  function change(key, value) {
    setValues(previous => ({ ...previous, [key]: value }))
    setMessage('')
    setError('')
  }

  function selectPhoto(input) {
    const file = input.files[0]
    input.setCustomValidity('')
    change('photo', '')
    if (!file) return
    if (file.size > 200 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      const message = 'Choose a JPG, PNG or WebP up to 200 KB.'
      input.setCustomValidity(message)
      setError(message)
      return
    }
    const reader = new FileReader()
    setBusy(true)
    reader.onload = () => change('photo', reader.result)
    reader.onerror = () => {
      input.setCustomValidity('Cannot read this photo.')
      setError('Cannot read this photo.')
    }
    reader.onloadend = () => setBusy(false)
    reader.readAsDataURL(file)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (saving.current || busy) return
    saving.current = true
    setBusy(true)
    setMessage('')
    setError('')
    try {
      const cleaned = {}
      for (const [key, label, type, optional] of fields) {
        const value = values[key]
        cleaned[key] = typeof value === 'string' && type !== 'password' ? value.trim() : value
        if (!optional && !cleaned[key]) throw new Error('Please complete “' + label + '”.')
      }
      await onSave(cleaned)
      setMessage(success)
      onDone?.()
    } catch (error) {
      setError(error.message)
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  return (
    <form className="account-form" onSubmit={handleSubmit}>
      {fields.map(([key, label, type = 'text', optional]) => {
        const props = {
          name: key, required: !optional, value: values[key],
          onChange: event => change(key, event.target.value),
        }
        if (type === 'checkbox') return (
          <label key={key} className="check-line">
            <input type="checkbox" name={key} required={!optional} checked={values[key]}
              onChange={event => change(key, event.target.checked)} />
            {label}
          </label>
        )
        return (
          <label key={key} className={type === 'textarea' ? 'wide' : undefined}>
            {label}
            {Array.isArray(type) ? (
              <select {...props}>
                <option value="">Choose an option</option>
                {type.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            ) : type === 'textarea' ? <textarea {...props} rows="3" /> :
              type === 'file' ? <input type="file" name={key} disabled={busy} accept="image/png,image/jpeg,image/webp"
                onChange={event => selectPhoto(event.target)} /> :
                <input {...props} type={type} minLength={key === 'password' && submit === 'Create account' ? 8 : undefined} />}
          </label>
        )
      })}
      {children}
      {error && <p className="wide" role="alert">{error}</p>}
      {message && <p className="wide" role="status">{message}</p>}
      <div className="wide"><button className="btn" disabled={busy} type="submit">{submit}</button></div>
    </form>
  )
}
