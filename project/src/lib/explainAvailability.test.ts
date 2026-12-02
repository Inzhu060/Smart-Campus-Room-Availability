import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  explainAvailability,
  validateRequest,
  validateResponse,
  ExplainValidationError,
  FALLBACK_EXPLANATION,
  EXPLANATION_MAX,
  ROOM_LABEL_MAX,
} from './explainAvailability';
import { ExplainRequest, ExplainResponse, ExplainAdapter } from './explainAvailability';

function req(overrides: Partial<ExplainRequest> = {}): ExplainRequest {
  return {
    roomLabel: 'Room 204 — CS Lab',
    startLabel: '9:30 AM',
    endLabel: '10:30 AM',
    isAvailable: true,
    reasonCode: 'available',
    ...overrides,
  };
}

describe('validateRequest', () => {
  it('accepts a well-formed available request', () => {
    expect(() => validateRequest(req())).not.toThrow();
  });

  it('rejects empty roomLabel', () => {
    expect(() => validateRequest(req({ roomLabel: '   ' }))).toThrow(ExplainValidationError);
  });

  it('rejects overly long roomLabel', () => {
    expect(() => validateRequest(req({ roomLabel: 'x'.repeat(ROOM_LABEL_MAX + 1) }))).toThrow(ExplainValidationError);
  });

  it('rejects malformed startLabel', () => {
    expect(() => validateRequest(req({ startLabel: '25:00', isAvailable: false, reasonCode: 'overlap' }))).toThrow(ExplainValidationError);
  });

  it('rejects overly long startLabel', () => {
    expect(() => validateRequest(req({ startLabel: 'x'.repeat(20), isAvailable: false, reasonCode: 'overlap' }))).toThrow(ExplainValidationError);
  });

  it('rejects empty endLabel', () => {
    expect(() => validateRequest(req({ endLabel: '', isAvailable: false, reasonCode: 'overlap' }))).toThrow(ExplainValidationError);
  });

  it('rejects non-boolean isAvailable', () => {
    expect(() => validateRequest({ ...req(), isAvailable: 'yes' as unknown as boolean })).toThrow(ExplainValidationError);
  });

  it('rejects unknown reasonCode string', () => {
    expect(() => validateRequest({ ...req(), reasonCode: 'bogus' as unknown as ExplainRequest['reasonCode'] })).toThrow(ExplainValidationError);
  });

  it('rejects isAvailable=true with non-available reasonCode', () => {
    expect(() => validateRequest(req({ isAvailable: true, reasonCode: 'overlap' }))).toThrow(ExplainValidationError);
  });

  it('rejects isAvailable=false with reasonCode=available', () => {
    expect(() => validateRequest(req({ isAvailable: false, reasonCode: 'available' }))).toThrow(ExplainValidationError);
  });
});

describe('validateResponse', () => {
  it('accepts a valid short response', () => {
    const out = validateResponse({ explanation: 'Room is free. No overlaps.' });
    expect(out.explanation).toBe('Room is free. No overlaps.');
  });

  it('rejects empty explanation', () => {
    expect(() => validateResponse({ explanation: '   ' })).toThrow(ExplainValidationError);
  });

  it('rejects overly long explanation', () => {
    expect(() => validateResponse({ explanation: 'x'.repeat(EXPLANATION_MAX + 1) })).toThrow(ExplainValidationError);
  });

  it('rejects more than two sentences', () => {
    expect(() => validateResponse({ explanation: 'One. Two. Three.' })).toThrow(ExplainValidationError);
  });

  it('rejects non-object response', () => {
    expect(() => validateResponse(null as unknown as ExplainResponse)).toThrow(ExplainValidationError);
  });
});

describe('explainAvailability templates', () => {
  it('available', async () => {
    const out = await explainAvailability(req({ isAvailable: true, reasonCode: 'available' }));
    expect(out.explanation).toContain('free from');
    expect(out.explanation).toContain('Room 204 — CS Lab');
  });

  it('overlap', async () => {
    const out = await explainAvailability(req({ isAvailable: false, reasonCode: 'overlap' }));
    expect(out.explanation).toContain('overlapping');
  });

  it('blocked', async () => {
    const out = await explainAvailability(req({ isAvailable: false, reasonCode: 'blocked' }));
    expect(out.explanation).toContain('blocked');
  });

  it('invalid_time', async () => {
    const out = await explainAvailability(req({ isAvailable: false, reasonCode: 'invalid_time' }));
    expect(out.explanation).toContain('not valid');
  });

  it('past_time', async () => {
    const out = await explainAvailability(req({ isAvailable: false, reasonCode: 'past_time' }));
    expect(out.explanation).toContain('current time');
  });

  it('no_room', async () => {
    const out = await explainAvailability(req({ isAvailable: false, reasonCode: 'no_room', roomLabel: '—' }));
    expect(out.explanation).toContain('No room is selected');
  });

  it('unknown reason still yields a safe explanation, never "available"', async () => {
    const out = await explainAvailability(req({ isAvailable: false, reasonCode: 'unknown' }));
    expect(out.explanation).toContain('unexpected reason');
  });
});

describe('explainAvailability fallbacks', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('returns fallback on simulated adapter failure', async () => {
    const failing: ExplainAdapter = async () => { throw new Error('adapter down'); };
    const out = await explainAvailability(req({ isAvailable: false, reasonCode: 'overlap' }), failing);
    expect(out.explanation).toBe(FALLBACK_EXPLANATION);
  });

  it('returns fallback on timeout', async () => {
    const slow: ExplainAdapter = () => new Promise<ExplainResponse>((resolve) => {
      setTimeout(() => resolve({ explanation: 'late' }), 5000);
    });
    const p = explainAvailability(req({ isAvailable: false, reasonCode: 'overlap' }), slow, 1500);
    await vi.advanceTimersByTimeAsync(1600);
    const out = await p;
    expect(out.explanation).toBe(FALLBACK_EXPLANATION);
  });

  it('returns fallback when adapter output is malformed', async () => {
    const bad: ExplainAdapter = async () => ({ explanation: '' });
    const out = await explainAvailability(req({ isAvailable: false, reasonCode: 'overlap' }), bad);
    expect(out.explanation).toBe(FALLBACK_EXPLANATION);
  });

  it('returns fallback when adapter output exceeds length', async () => {
    const bad: ExplainAdapter = async () => ({ explanation: 'x'.repeat(EXPLANATION_MAX + 10) });
    const out = await explainAvailability(req({ isAvailable: false, reasonCode: 'overlap' }), bad);
    expect(out.explanation).toBe(FALLBACK_EXPLANATION);
  });

  it('clears timeout timer on success', async () => {
    const fast: ExplainAdapter = async (r) => ({ explanation: `${r.roomLabel} is free.` });
    const p = explainAvailability(req({ isAvailable: true, reasonCode: 'available' }), fast, 1500);
    const out = await p;
    expect(out.explanation).toContain('is free');
    vi.advanceTimersByTime(2000);
  });
});
