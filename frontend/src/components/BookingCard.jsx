import { useState } from 'react'
import {
  formatCountyDate, formatDateTime, aboutDuration, aboutDaysSince,
  formatMoney, formatHeight, formatRace, formatSex,
} from '../format'
import { displayName } from '../names'

// Notes about records that may be out of date. In-custody only: a release
// doesn't go stale.
function staleNote(e) {
  if (e.status !== 'in_custody') return null
  if (e.missingSince) {
    return `Not on the county's roster since ${formatDateTime(e.missingSince)}, but the county's detail page didn't confirm a release. Status may be out of date.`
  }
  if (e.detailStatus === 'failed') {
    return `The county's detail page couldn't be read on the last check${e.detailFetchedAt ? `; details shown are from ${formatDateTime(e.detailFetchedAt)}` : ''}.`
  }
  if (e.detailStatus === 'disagrees') {
    return "The county's roster lists this person, but its detail page says released. Status may be out of date."
  }
  return null
}

function Field({ label, value }) {
  return (
    <div><dt className="detail-label">{label}</dt><dd className="detail-value">{value ?? 'N/A'}</dd></div>
  )
}

// One person as a ruled row that opens to show details, as on Mason's roster
// page. Same fields as before; only the layout changed.
export default function BookingCard({ entry: e }) {
  // Details are only built once a row is opened.
  const [open, setOpen] = useState(false)
  const isReleased = e.status === 'released'
  const held = isReleased ? aboutDuration(e.bookingDate, e.releasedAt) : aboutDaysSince(e.bookingDate)
  const note = staleNote(e)

  return (
    <details className="inmate-row" onToggle={ev => setOpen(ev.currentTarget.open)}>
      <summary>
        <span className="inmate-name">{displayName(e.name)}</span>
        <span className="inmate-meta">
          {held && <span className="inmate-held">{isReleased ? 'Held' : 'In custody'} {held}</span>}
          <span className="inmate-time">Booked {formatCountyDate(e.bookingDate) || 'date unknown'}</span>
          <span className={`tag ${isReleased ? 'tag-released' : 'tag-custody'}`}>
            {isReleased ? 'Released' : 'In Custody'}
          </span>
        </span>
        <svg className="chevron" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6"/></svg>
      </summary>

      {open && <div className="inmate-details">
        {note && <div className="card-note">{note}</div>}

        <div className="detail-row">
          <span className="detail-label">Booking</span>
          <span className="detail-value">#{e.bookingNumber}</span>
        </div>
        {isReleased && (
          <div className="detail-row">
            <span className="detail-label">Released</span>
            <span className="detail-value">
              Between {formatDateTime(e.lastSeenInCustodyAt)} and {formatDateTime(e.releasedAt)}
              <span className="approx"> (detected; the county doesn't publish release times)</span>
            </span>
          </div>
        )}
        {!isReleased && e.schedRelease && (
          <div className="detail-row">
            <span className="detail-label">Scheduled release (county)</span>
            <span className="detail-value">{formatCountyDate(e.schedRelease)}</span>
          </div>
        )}

        <dl className="detail-grid">
          <Field label="Age" value={e.age} />
          <Field label="Sex" value={formatSex(e.sex)} />
          <Field label="Race" value={formatRace(e.race)} />
          <Field label="Height" value={formatHeight(e.height)} />
          <Field label="Weight" value={e.weight ? `${e.weight} lbs` : null} />
          <Field label="Hair" value={e.hair} />
          <Field label="Eyes" value={e.eyes} />
        </dl>

        {e.charges?.length > 0 && (
          <div className="charges">
            <h4 className="detail-label">Charges ({e.charges.length})</h4>
            {e.charges.map((c, i) => (
              <div key={i} className="charge-row">
                <div className="charge-violation">
                  {c.violation}
                  {c.addDesc && <span className="charge-add-desc"> — {c.addDesc}</span>}
                  {c.level && <span className="charge-level">Level {c.level}</span>}
                  {c.cleared && <span className="charge-cleared"> ✓ Cleared</span>}
                </div>
                {(c.bondAmount > 0 || c.cashAmount > 0) && (
                  <div className="charge-sub">
                    Bail set{c.bondBailType ? ` (${c.bondBailType})` : ''}: {formatMoney(c.bondAmount)}
                    {c.cashAmount > 0 && <> · Cash: {formatMoney(c.cashAmount)}</>}
                  </div>
                )}
                {c.nextCourtDate && <div className="charge-sub">Next court date: {formatCountyDate(c.nextCourtDate)}</div>}
                {c.arrestAgency && <div className="charge-sub">Arresting agency: {c.arrestAgency}</div>}
              </div>
            ))}
          </div>
        )}
      </div>}
    </details>
  )
}
