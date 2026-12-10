import { formatDateTime } from '../format'

// The in-custody count and last check time, as the lede sentence under the
// masthead (same place Mason's roster page puts its lede).
export default function StatBar({ status }) {
  return (
    <p className="serif">
      {status.inCustody} {status.inCustody === 1 ? 'person' : 'people'} in custody now.
      <span className="lede-sub">Last checked {formatDateTime(status.lastUpdated)} (about every 30 min)</span>
    </p>
  )
}
