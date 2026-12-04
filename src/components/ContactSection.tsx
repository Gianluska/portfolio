import { useState, type SubmitEvent } from 'react'
import { contact } from '../data/contact'
import { sound } from '../lib/sound'
import './contact.css'

type Status = 'idle' | 'sending' | 'sent' | 'failed' | 'unconfigured'

const messages: Record<Status, string> = {
  idle: '',
  sending: 'Sending…',
  sent: 'Message sent. I’ll get back to you soon.',
  failed: 'Message not sent. Try again or reach out on ',
  unconfigured: 'The form isn’t connected yet. Reach out on ',
}

export default function ContactSection({ onSentChange }: { onSentChange: (sent: boolean) => void }) {
  const [status, setStatus] = useState<Status>('idle')
  const sending = status === 'sending'
  const sent = status === 'sent'
  const showAlternative = status === 'failed' || status === 'unconfigured'

  async function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (sending || sent) return
    if (!contact.endpoint) {
      sound.play('error')
      return setStatus('unconfigured')
    }
    setStatus('sending')
    try {
      const response = await fetch(contact.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      })
      if (!response.ok) throw new Error(`${response.status}`)
    } catch {
      sound.play('error')
      setStatus('failed')
      return
    }
    form.reset()
    sound.play('sent')
    setStatus('sent')
    onSentChange(true)
  }

  function startDraft() {
    if (!sent) return
    setStatus('idle')
    onSentChange(false)
  }

  return (
    <section className="contact-view" tabIndex={-1} aria-labelledby="contact-title" inert>
      <div className="contact-backdrop">
        <div className="contact-earth-anchor" />
      </div>
      <button type="button" className="contact-return scene-button">
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M6 11V2M2 6l4-4 4 4" fill="none" stroke="currentColor" />
        </svg>
        Back to about
      </button>
      <div className="contact-layout">
        {/* The scene measures this box to place and size the nozzle. */}
        <div className="contact-rocket" aria-hidden="true" />
        <h2 id="contact-title" className="contact-title">
          <span className="contact-title__text">Get in touch</span>
          <canvas className="contact-title__heat" aria-hidden="true" />
        </h2>
        <form className="contact-form" onSubmit={send} onInput={startDraft} aria-describedby="contact-status" aria-busy={sending}>
          <div className="contact-form__row">
            <label className="contact-field">
              <span className="contact-field__label">Name</span>
              <input name="name" autoComplete="name" readOnly={sending} required />
            </label>
            <label className="contact-field">
              <span className="contact-field__label">Your email</span>
              <input name="email" type="email" autoComplete="email" readOnly={sending} required />
            </label>
          </div>
          <label className="contact-field">
            <span className="contact-field__label">Message</span>
            <textarea name="message" rows={3} readOnly={sending} required />
          </label>
          {/* Left empty by people; bots that fill every field are dropped by the form service. */}
          <input className="contact-form__trap" name="_gotcha" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <div className="contact-form__footer">
            <p id="contact-status" className="contact-form__status" role="status">
              {messages[status]}
              {showAlternative && (
                <><a className="scene-link" href={contact.linkedIn} target="_blank" rel="noopener">
                  LinkedIn <span className="scene-link__arrow" aria-hidden="true">↗</span>
                </a>.</>
              )}
            </p>
            <button type="submit" className="contact-form__send" data-sent={sent || undefined} disabled={sending || sent}>
              {sent ? 'Sent' : 'Send'}
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d={sent ? 'M2 6l2.5 2.5L10 3' : 'M1 6h9M6 2l4 4-4 4'} fill="none" stroke="currentColor" />
              </svg>
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}
