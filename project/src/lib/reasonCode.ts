import { AvailabilityResult } from './availability';

export type ReasonCode =
  | 'available'
  | 'blocked'
  | 'invalid_time'
  | 'past_time'
  | 'too_long'
  | 'overlap'
  | 'no_room'
  | 'unknown';

const NO_ROOM_PREFIX = 'Please select a room.';
const BLOCKED_PREFIX = 'This room is blocked and cannot be booked.';
const INVALID_VALID = 'Please enter valid start and end times.';
const INVALID_ORDER = 'End time must be after the start time.';
const INVALID_RANGE = 'Times must be within';
const PAST_PREFIX = 'Start time must be after the current time';
const TOO_LONG_PREFIX = 'Bookings cannot be longer than';
const OVERLAP_PREFIX = 'Overlaps an existing booking';

export function deriveReasonCode(result: AvailabilityResult): ReasonCode {
  if (result.available) return 'available';
  const reason = (result.reason ?? '').trim();
  if (reason === NO_ROOM_PREFIX) return 'no_room';
  if (reason === BLOCKED_PREFIX) return 'blocked';
  if (reason === INVALID_VALID || reason === INVALID_ORDER || reason.startsWith(INVALID_RANGE)) {
    return 'invalid_time';
  }
  if (reason.startsWith(PAST_PREFIX)) return 'past_time';
  if (reason.startsWith(TOO_LONG_PREFIX)) return 'too_long';
  if (reason.startsWith(OVERLAP_PREFIX)) return 'overlap';
  return 'unknown';
}
