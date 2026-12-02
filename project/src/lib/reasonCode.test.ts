import { describe, expect, it } from 'vitest';
import { deriveReasonCode, ReasonCode } from './reasonCode';
import { AvailabilityResult } from './availability';

function res(available: boolean, reason?: string): AvailabilityResult {
  return available ? { available: true } : { available: false, reason };
}

describe('deriveReasonCode', () => {
  it('available -> "available"', () => {
    expect(deriveReasonCode(res(true))).toBe('available');
    expect(deriveReasonCode(res(true, undefined))).toBe('available');
  });

  it('no room', () => {
    expect(deriveReasonCode(res(false, 'Please select a room.'))).toBe('no_room');
  });

  it('blocked', () => {
    expect(deriveReasonCode(res(false, 'This room is blocked and cannot be booked.'))).toBe('blocked');
  });

  it('invalid valid times', () => {
    expect(deriveReasonCode(res(false, 'Please enter valid start and end times.'))).toBe('invalid_time');
  });

  it('invalid order', () => {
    expect(deriveReasonCode(res(false, 'End time must be after the start time.'))).toBe('invalid_time');
  });

  it('invalid range (dynamic en-dash boundary message)', () => {
    expect(deriveReasonCode(res(false, 'Times must be within 12:00 AM\u201311:59 PM.'))).toBe('invalid_time');
  });

  it('past time (dynamic current-time message)', () => {
    expect(deriveReasonCode(res(false, 'Start time must be after the current time (9:00 AM).'))).toBe('past_time');
  });

  it('too long (dynamic limit message)', () => {
    expect(deriveReasonCode(res(false, 'Bookings cannot be longer than 120 minutes.'))).toBe('too_long');
  });

  it('overlap (dynamic booking-range message)', () => {
    expect(deriveReasonCode(res(false, 'Overlaps an existing booking (10:00 AM\u201311:00 AM).'))).toBe('overlap');
  });

  it('unknown reason falls back safely, never "available"', () => {
    expect(deriveReasonCode(res(false, 'Some new reason not yet mapped.'))).toBe('unknown');
  });

  it('missing reason on unavailable result falls back safely', () => {
    expect(deriveReasonCode({ available: false })).toBe('unknown');
  });

  it('never returns "available" for an unavailable result', () => {
    const codes: ReasonCode[] = [
      deriveReasonCode(res(false, 'Please select a room.')),
      deriveReasonCode(res(false, 'This room is blocked and cannot be booked.')),
      deriveReasonCode(res(false, 'Please enter valid start and end times.')),
      deriveReasonCode(res(false, 'End time must be after the start time.')),
      deriveReasonCode(res(false, 'Times must be within 12:00 AM\u201311:59 PM.')),
      deriveReasonCode(res(false, 'Start time must be after the current time (9:00 AM).')),
      deriveReasonCode(res(false, 'Bookings cannot be longer than 120 minutes.')),
      deriveReasonCode(res(false, 'Overlaps an existing booking (10:00 AM\u201311:00 AM).')),
      deriveReasonCode(res(false, 'Unknown.')),
      deriveReasonCode({ available: false }),
    ];
    expect(codes.every((c) => c !== 'available')).toBe(true);
  });
});
