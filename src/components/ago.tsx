import { differenceInCalendarDays, differenceInMinutes, format } from "date-fns"

/** "Just now", "5 min ago", "2 hours ago", "Yesterday", "3 days ago", then the date from 7 days on. */
export function ago(d: Date, now = new Date()) {
  const min = differenceInMinutes(now, d)
  const days = differenceInCalendarDays(now, d)
  if (min < 1) return "Just now"
  if (min < 60) return `${min} min ago`
  if (days === 0) return `${Math.floor(min / 60)} hour${min < 120 ? "" : "s"} ago`
  if (days === 1) return "Yesterday"
  if (days < 7) return `${days} days ago`
  return format(d, "d MMM yyyy")
}

/** Relative time; hover (title) and screen readers get the exact date and time. */
export function Ago({ iso }: { iso: string }) {
  const d = new Date(iso)
  const full = format(d, "d MMM yyyy, h:mm a")
  return <time dateTime={iso} title={full}>{ago(d)}</time>
}
