/** Time left, as 17:42. A started second still counts, so 0:00 means that time is up. */
export function clock(ms) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Time spent, as "1 mnt 52 dtk". */
export function duration(ms) {
  const s = Math.round(ms / 1000), min = Math.floor(s / 60);
  return [min && `${min} mnt`, (s % 60 || !min) && `${s % 60} dtk`].filter(Boolean).join(' ');
}

const DATE = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
export const date = ms => DATE.format(ms);

/** The first `limit` characters at most, cut between words. */
export function short(text, limit) {
  if (text.length <= limit) return text;
  return `${text.slice(0, limit).replace(/\W*\s\S*$/, '')}…`;
}
