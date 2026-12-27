import { Link } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import useEntrance from './home/useEntrance'
import browsing from '../assets/borrowing/undraw_browsing_z5g5.svg'
import pickup from '../assets/borrowing/wheelchair-pickup.png'
import './BorrowingGuide.css'

export function BorrowingGuide() {
  const timeline = useEntrance<HTMLOListElement>()
  const photo = useEntrance<HTMLDivElement>()
  const steps = [
    ['Find an item', 'Open Borrow equipment, choose your city and filter by equipment type. Each card shows if the item is available today.'],
    ['Check the details', 'Open an item to see its condition, accessories, pickup point and the partner who manages it.'],
    ['Request your dates', 'Sign in, choose your pickup and return dates, confirm your contact details and accept the loan terms.'],
    ['Wait for approval', 'Your request appears as Pending in My Activity. The partner approves or declines it and tells you why.'],
    ['Pick up the item', 'Collect the item from the partner on the agreed day. Staff check its condition with you before you leave.'],
    ['Return it on time', 'Bring the item back to the same partner by the return date. Need more time? Request an extension in My Activity.'],
  ]

  return (
    <article className="borrowing-guide">
      <header>
        <div>
          <h1>Borrowing guide</h1>
          <p>Borrowing through MedaNet is free. Here is what happens from your first search to the return.</p>
        </div>
        <img className="guide-art" src={browsing} alt="" />
      </header>

      <PageSection id="steps" title="Step by step">
        <div className="guide-steps">
          <ol ref={timeline} role="list">
            {steps.map(([title, text], index) => (
              <li key={title}>
                <span aria-hidden="true">{index + 1}</span>
                <strong>{title}.</strong>
                <p>{text}</p>
              </li>
            ))}
          </ol>
          <div className="guide-photo" ref={photo}>
            <img className="guide-art" src={pickup} alt="A lending partner showing a wheelchair to a borrower" loading="lazy" />
            <svg aria-hidden="true" viewBox="0 0 100 130" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
              <path pathLength="1" d="M83 5C16 24 7 83 44 80C79 77 58 35 32 61C16 80 33 112 81 124" />
            </svg>
          </div>
        </div>
      </PageSection>

      <PageSection id="specialist" title="Specialist equipment">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" />
          <path d="M12 11v5M12 7.5v.3" />
        </svg>
        <p>
          Hospital beds and patient lifts need transport or setup, so they cannot be reserved online.
          Contact the partner directly from the equipment page to arrange them.
        </p>
      </PageSection>

      <PageSection id="next" title="Ready to start?">
        <Link className="btn" to="/equipment">Browse equipment</Link>
        <p>
          <Link className="text-link" to="/terms">Read the loan terms</Link>
          {' · '}
          <Link className="text-link" to="/resources/faq">FAQ</Link>
        </p>
      </PageSection>
    </article>
  )
}

export function LoanTerms() {
  return (
    <PageLayout title="Loan terms">
      <p>These terms apply to every loan made through a MedaNet lending partner.</p>

      <PageSection id="cost" title="Cost">
        <ul>
          <li>Regular loans are free and deposit-free.</li>
          <li>For specialist items, the partner confirms any transport or setup cost with you before the loan.</li>
        </ul>
      </PageSection>

      <PageSection id="dates" title="Dates and extensions">
        <ul>
          <li>You choose the pickup and return dates. The partner must approve them.</li>
          <li>Return the item to the same partner by the agreed date.</li>
          <li>You can request an extension in My Activity. Items lent by private owners cannot be kept past the owner's return date.</li>
        </ul>
      </PageSection>

      <PageSection id="care" title="Caring for the equipment">
        <ul>
          <li>Use the item only for its intended purpose and keep all accessories together.</li>
          <li>Do not repair or change the item yourself.</li>
          <li>Clean the item before returning it.</li>
        </ul>
      </PageSection>

      <PageSection id="damage" title="Problems and damage">
        <ul>
          <li>Stop using the item if it is no longer safe, and report the problem in My Activity as soon as possible.</li>
          <li>At return, the partner compares the item with its pickup record.</li>
          <li>If there is damage, the partner agrees a repair or replacement with you. Normal wear and tear is never charged.</li>
        </ul>
      </PageSection>

      <PageSection id="medical" title="Medical advice">
        <p>MedaNet does not give medical advice. Ask your doctor or physiotherapist which equipment is right for you.</p>
      </PageSection>
    </PageLayout>
  )
}

export function Privacy() {
  return (
    <PageLayout title="Privacy">
      <p>MedaNet is a classroom prototype. This page explains how the demo handles information.</p>

      <PageSection id="what" title="What we store">
        <ul>
          <li>Your name, email address, phone number and any lending partner application.</li>
          <li>Borrowing requests, loans, extensions, issue reports, equipment offers and photos you upload.</li>
          <li>Community posts, comments and reports.</li>
        </ul>
      </PageSection>

      <PageSection id="where" title="Where it is stored">
        <p>
          MedaNet uses Supabase for sign-in, shared records and photo storage. Your browser remembers
          your session. Sign out when you finish on a shared device.
        </p>
      </PageSection>

      <PageSection id="who" title="Who can see your details">
        <ul>
          <li>Approved organizations publish their contact details in the partner directory.</li>
          <li>You and the partner handling your request or offer can see the related contact details and records.</li>
          <li>Anyone can read community posts and comments, including the profile name you used when posting. Reports do not publicly identify the reporter.</li>
          <li>Your original offer photo is private to you and the receiving partner. If you agree to share it, a copy can appear in the public catalog. Anyone with the public link can view or save that copy.</li>
          <li>Issue photos are shared with the borrower and the partner handling the loan.</li>
        </ul>
      </PageSection>

      <PageSection id="demo" title="Demo notice">
        <p>
          Use fictional details and sample photos only. Please keep personal and health information
          out of posts, comments and uploads.
        </p>
      </PageSection>
    </PageLayout>
  )
}
