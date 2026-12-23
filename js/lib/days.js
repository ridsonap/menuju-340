const DAY = 86_400_000;

/** Number of the local calendar day, so "tomorrow" starts at midnight and not 24 hours later. */
export const dayNumber = ms => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60_000) / DAY);
