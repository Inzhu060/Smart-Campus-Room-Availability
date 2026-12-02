import { ReasonCode } from './reasonCode';

export interface ExplainRequest {
  roomLabel: string;
  startLabel: string;
  endLabel: string;
  isAvailable: boolean;
  reasonCode: ReasonCode;
}

export interface ExplainResponse {
  explanation: string;
}

export type ExplainAdapter = (req: ExplainRequest) => Promise<ExplainResponse>;

export const EXPLAIN_TIMEOUT_MS = 1500;

export const ROOM_LABEL_MAX = 80;
export const TIME_LABEL_MAX = 16;
export const EXPLANATION_MAX = 200;
export const EXPLANATION_MAX_SENTENCES = 2;

export const FALLBACK_EXPLANATION =
  'Availability explanation is unavailable. See the result above for the authoritative status.';

export class ExplainValidationError extends Error {
  constructor(public readonly field: string, message: string) {
    super(message);
    this.name = 'ExplainValidationError';
  }
}

const TIME_LABEL_RE = /^(0?[1-9]|1[0-2]):[0-5][0-9]\s?(am|pm)$/i;

function countSentences(text: string): number {
  const parts = text.split(/[.!?]+/).map((s) => s.trim()).filter((s) => s.length > 0);
  return parts.length;
}

export function validateRequest(req: ExplainRequest): void {
  if (typeof req.roomLabel !== 'string' || req.roomLabel.trim().length === 0) {
    throw new ExplainValidationError('roomLabel', 'roomLabel must be a non-empty string.');
  }
  if (req.roomLabel.length > ROOM_LABEL_MAX) {
    throw new ExplainValidationError('roomLabel', `roomLabel must be at most ${ROOM_LABEL_MAX} characters.`);
  }
  if (typeof req.startLabel !== 'string' || req.startLabel.trim().length === 0) {
    throw new ExplainValidationError('startLabel', 'startLabel must be a non-empty string.');
  }
  if (!TIME_LABEL_RE.test(req.startLabel.trim())) {
    throw new ExplainValidationError('startLabel', 'startLabel must look like a time, e.g. "9:30 AM".');
  }
  if (req.startLabel.length > TIME_LABEL_MAX) {
    throw new ExplainValidationError('startLabel', `startLabel must be at most ${TIME_LABEL_MAX} characters.`);
  }
  if (typeof req.endLabel !== 'string' || req.endLabel.trim().length === 0) {
    throw new ExplainValidationError('endLabel', 'endLabel must be a non-empty string.');
  }
  if (!TIME_LABEL_RE.test(req.endLabel.trim())) {
    throw new ExplainValidationError('endLabel', 'endLabel must look like a time, e.g. "10:30 AM".');
  }
  if (req.endLabel.length > TIME_LABEL_MAX) {
    throw new ExplainValidationError('endLabel', `endLabel must be at most ${TIME_LABEL_MAX} characters.`);
  }
  if (typeof req.isAvailable !== 'boolean') {
    throw new ExplainValidationError('isAvailable', 'isAvailable must be a boolean.');
  }
  if (typeof req.reasonCode !== 'string') {
    throw new ExplainValidationError('reasonCode', 'reasonCode must be a string.');
  }
  const validCodes: ReasonCode[] = ['available', 'blocked', 'invalid_time', 'past_time', 'too_long', 'overlap', 'no_room', 'unknown'];
  if (!validCodes.includes(req.reasonCode)) {
    throw new ExplainValidationError('reasonCode', `reasonCode must be one of: ${validCodes.join(', ')}.`);
  }
  if (req.isAvailable && req.reasonCode !== 'available') {
    throw new ExplainValidationError('consistency', 'isAvailable=true requires reasonCode="available".');
  }
  if (!req.isAvailable && req.reasonCode === 'available') {
    throw new ExplainValidationError('consistency', 'isAvailable=false must not use reasonCode="available".');
  }
}

export function validateResponse(res: ExplainResponse): ExplainResponse {
  if (!res || typeof res !== 'object') {
    throw new ExplainValidationError('response', 'Adapter returned a non-object response.');
  }
  if (typeof res.explanation !== 'string' || res.explanation.trim().length === 0) {
    throw new ExplainValidationError('explanation', 'explanation must be a non-empty string.');
  }
  if (res.explanation.length > EXPLANATION_MAX) {
    throw new ExplainValidationError('explanation', `explanation must be at most ${EXPLANATION_MAX} characters.`);
  }
  if (countSentences(res.explanation) > EXPLANATION_MAX_SENTENCES) {
    throw new ExplainValidationError('explanation', `explanation must be at most ${EXPLANATION_MAX_SENTENCES} sentences.`);
  }
  return { explanation: res.explanation.trim() };
}

const TEMPLATES: Record<ReasonCode, (req: ExplainRequest) => string> = {
  available: (r) => `${r.roomLabel} is free from ${r.startLabel} to ${r.endLabel}. No existing bookings overlap this slot.`,
  blocked: (r) => `${r.roomLabel} cannot be booked because it is currently blocked.`,
  invalid_time: (r) => `The requested times for ${r.roomLabel} are not valid. Please check the start and end values.`,
  past_time: (r) => `The start time for ${r.roomLabel} is at or before the current time. Choose a later start.`,
  too_long: (r) => `The requested slot for ${r.roomLabel} exceeds the 120-minute booking limit.`,
  overlap: (r) => `${r.roomLabel} has an existing booking overlapping ${r.startLabel} to ${r.endLabel}. Try a different slot.`,
  no_room: () => `No room is selected. Please choose a room to check its availability.`,
  unknown: () => `The availability check returned an unexpected reason. Refer to the result above.`,
};

export const mockExplainAdapter: ExplainAdapter = async (req) => {
  const text = TEMPLATES[req.reasonCode](req);
  return { explanation: text };
};

export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Explain adapter timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (val) => { clearTimeout(timer); resolve(val); },
      (err) => { clearTimeout(timer); reject(err); }
    );
  });
}

export async function explainAvailability(
  req: ExplainRequest,
  adapter: ExplainAdapter = mockExplainAdapter,
  timeoutMs: number = EXPLAIN_TIMEOUT_MS
): Promise<ExplainResponse> {
  validateRequest(req);
  try {
    const raw = await withTimeout(adapter(req), timeoutMs);
    return validateResponse(raw);
  } catch {
    return { explanation: FALLBACK_EXPLANATION };
  }
}
