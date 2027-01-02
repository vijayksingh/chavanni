/** Schedule presets offered in Settings. */
export const CRON_PRESETS: string[] = [
  "30 3 * * *",
  "30 23 * * *",
  "0 19 * * 1-5",
  "45 23 * * 1-5",
  "0 */6 * * *",
  "0 4 * * 0",
  "0 6 15 * *",
];

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/** "Weekdays 19:00" for "0 19 * * 1-5", or null for a schedule that only cron can say. */
export function cronInWords(cron: string): string | null {
  const every = /^0 \*\/(\d{1,2}) \* \* \*$/.exec(cron);
  // "Every 5 hours" would be untrue: cron starts again at midnight.
  if (every) return Number(every[1]) > 1 && Number(every[1]) < 24 && 24 % Number(every[1]) === 0 ? `Every ${Number(every[1])} hours` : null;
  const m = /^(\d{1,2}) (\d{1,2}) (\*|\d{1,2}) \* (\*|[0-6](?:-[0-6])?)$/.exec(cron);
  if (!m) return null;
  const [, minute, hour, date, days] = m;
  if (Number(minute) > 59 || Number(hour) > 23) return null;
  const time = `${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`;
  if (date !== "*") {
    // A month without a 29th, 30th or 31st is skipped, so those aren't simply monthly.
    if (days !== "*" || Number(date) < 1 || Number(date) > 28) return null;
    return `Monthly, ${ordinal(Number(date))} ${time}`;
  }
  if (days === "*") return `Daily ${time}`;
  if (days === "1-5") return `Weekdays ${time}`;
  const [from, to] = days.split("-").map(Number);
  if (to === undefined) return `${DAYS[from]} ${time}`;
  return from < to ? `${DAYS[from]}–${DAYS[to]} ${time}` : null;
}
