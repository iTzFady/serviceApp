const twoDigits = (value) => String(value).padStart(2, "0");

export function bookingTimestamp(date, time) {
  const day = date instanceof Date
    ? `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`
    : date;
  const clock = time instanceof Date
    ? `${twoDigits(time.getHours())}:${twoDigits(time.getMinutes())}`
    : time;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(clock)) {
    return null;
  }

  const parsed = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== day) return null;
  return `${day}T${clock}:00`;
}
