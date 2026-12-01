export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTime12Hour(value) {
  if (!value) return '--';
  const match = String(value).trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) return String(value);

  let hours = Number(match[1]);
  const minutes = match[2];
  const period = match[3]?.toUpperCase();
  if (period) hours = (hours % 12) + (period === 'PM' ? 12 : 0);
  const displayHours = (hours % 12) || 12;
  return `${displayHours}:${minutes} ${hours >= 12 ? 'PM' : 'AM'}`;
}
