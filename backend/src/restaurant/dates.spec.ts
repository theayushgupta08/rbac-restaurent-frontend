import { addDays, assertDate, localDate, startOfLocalDate } from './dates';

describe('restaurant calendar', () => {
  it('uses the restaurant date, not the server date', () => {
    const instant = new Date('2026-01-31T19:00:00Z');
    expect(localDate(instant, 'Asia/Kolkata')).toBe('2026-02-01');
    expect(localDate(instant, 'America/New_York')).toBe('2026-01-31');
  });

  it('finds local midnight, including on daylight-saving days', () => {
    expect(startOfLocalDate('2026-02-01', 'Asia/Kolkata').toISOString()).toBe(
      '2026-01-31T18:30:00.000Z',
    );
    expect(
      startOfLocalDate('2026-03-08', 'America/New_York').toISOString(),
    ).toBe('2026-03-08T05:00:00.000Z');
    expect(
      startOfLocalDate('2026-03-09', 'America/New_York').toISOString(),
    ).toBe('2026-03-09T04:00:00.000Z');
  });

  it('rejects dates that do not exist', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(() => assertDate('2026-02-30')).toThrow();
    expect(() => assertDate('01-02-2026')).toThrow();
  });
});
