import { BadRequestException } from '@nestjs/common';

/** Calendar date (YYYY-MM-DD) of an instant in a time zone. */
export function localDate(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function addDays(date: string, days: number) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

export function assertDate(date: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(Date.parse(`${date}T00:00:00Z`)) ||
    addDays(date, 0) !== date
  ) {
    throw new BadRequestException('Dates must use the YYYY-MM-DD format');
  }
}

/** The instant at which a calendar date starts in a time zone. */
export function startOfLocalDate(date: string, timeZone: string) {
  const target = Date.parse(`${date}T00:00:00Z`);
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  let guess = target;
  // Re-applying the offset converges across daylight-saving changes.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const part = Object.fromEntries(
      format
        .formatToParts(new Date(guess))
        .map(({ type, value }) => [type, Number(value)]),
    );
    guess +=
      target -
      Date.UTC(
        part.year,
        part.month - 1,
        part.day,
        part.hour,
        part.minute,
        part.second,
      );
  }
  return new Date(guess);
}
