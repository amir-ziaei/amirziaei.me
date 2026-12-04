// A fixed locale and time zone, so the server render and the browser's
// hydration produce the same text wherever either one runs.
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

export function formatDate(date: Date) {
  return dateFormat.format(date)
}
