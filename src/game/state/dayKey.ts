/** Daily reset boundary is Asia/Jakarta (WIB), as required by the economy rules. Server time, not device time, in later phases. */
const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Returns YYYY-MM-DD for the WIB calendar day containing `date`. */
export function wibDayKey(date: Date): string {
  return formatter.format(date);
}
