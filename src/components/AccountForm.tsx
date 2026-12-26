import type { ChangeEvent, FormEvent, ReactNode } from 'react'
import { useRef, useState } from 'react'

type FieldType = 'text' | 'tel' | 'email' | 'date' | 'password' | 'checkbox' | 'textarea' | 'file' | string[]
export type FormField = [key: string, label: string, type?: FieldType, optional?: boolean]
export type FormValues = Record<string, string | boolean>
export type FormProps = {
  fields: FormField[]
  initial?: Record<string, unknown>
  submit: string
  onSave: (values: FormValues) => void | Promise<void | string>
  onDone?: () => void
  success?: string
  children?: ReactNode
}

// The form holds text and checkboxes. Pass only the expected kind to each input.
export function textField(values: FormValues, key: string): string {
  const value = values[key]
  return typeof value === 'string' ? value : ''
}

function initialValues(fields: FormField[], initial: Record<string, unknown>): FormValues {
  const values: FormValues = {}
  for (const [key, , type] of fields) {
    const value = initial[key]
    values[key] = type === 'checkbox' ? value === true : typeof value === 'string' ? value : ''
  }
  return values
}

// Each field describes its key, visible label, input type (or select options) and optionality.
export default function AccountForm({ fields, initial = {}, submit, onSave, onDone, success = '', children }: FormProps) {
  const [values, setValues] = useState(() => initialValues(fields, initial))
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)

  function change(key: string, value: string | boolean) {
    setValues(previous => ({ ...previous, [key]: value }))
    setMessage('')
    setError('')
  }

  function selectPhoto(input: HTMLInputElement) {
    const file = input.files?.[0]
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
    reader.onload = () => change('photo', typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => {
      input.setCustomValidity('Cannot read this photo.')
      setError('Cannot read this photo.')
    }
    reader.onloadend = () => setBusy(false)
    reader.readAsDataURL(file)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving.current || busy) return
    saving.current = true
    setBusy(true)
    setMessage('')
    setError('')
    try {
      const cleaned: FormValues = {}
      for (const [key, label, type, optional] of fields) {
        const value = values[key]
        cleaned[key] = typeof value === 'string' && type !== 'password' ? value.trim() : value
        if (!optional && !cleaned[key]) throw new Error('Please complete “' + label + '”.')
      }
      const result = await onSave(cleaned)
      setMessage(typeof result === 'string' ? result : success)
      onDone?.()
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error))
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  return (
    <form className="account-form" onSubmit={handleSubmit}>
      {fields.map(([key, label, type = 'text', optional]) => {
        const props = {
          name: key, required: !optional, value: textField(values, key),
          onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => change(key, event.target.value),
        }
        if (type === 'checkbox') return (
          <label key={key} className="check-line">
            <input type="checkbox" name={key} required={!optional} checked={values[key] === true}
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
            ) : type === 'textarea' ? <textarea {...props} rows={3} /> :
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
