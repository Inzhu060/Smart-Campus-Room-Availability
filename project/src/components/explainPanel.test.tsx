import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, fireEvent, act } from '@testing-library/react';
import { ExplainPanel, ExplainStatus } from './ExplainPanel';
import { explainAvailability, ExplainRequest, ExplainResponse, ExplainAdapter } from '@/lib/explainAvailability';
import { useCallback, useEffect, useRef, useState } from 'react';

interface HarnessProps {
  adapter: ExplainAdapter;
  // Changing resultSignature simulates an input/result change mid-flight.
  signature?: string;
}

function ExplainPanelHarness({ adapter, signature = 'room|9:30 AM|10:30 AM|510|true|available' }: HarnessProps) {
  const [status, setStatus] = useState<ExplainStatus>('idle');
  const [explanation, setExplanation] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isFallback, setIsFallback] = useState(false);
  const reqIdRef = useRef(0);
  const mountedRef = useRef(true);
  const adapterRef = useRef(adapter);
  adapterRef.current = adapter;

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // Invalidate + clear on signature change.
  useEffect(() => {
    reqIdRef.current += 1;
    setStatus('idle');
    setExplanation(null);
    setErrorMessage(null);
    setIsFallback(false);
  }, [signature]);

  const request = useCallback(() => {
    if (status === 'loading') return;
    const myId = ++reqIdRef.current;
    const r: ExplainRequest = {
      roomLabel: 'Room 204 — CS Lab',
      startLabel: '9:30 AM',
      endLabel: '10:30 AM',
      isAvailable: true,
      reasonCode: 'available',
    };
    setStatus('loading');
    setExplanation(null);
    setErrorMessage(null);
    setIsFallback(false);
    explainAvailability(r, adapterRef.current).then(
      (out) => {
        if (!mountedRef.current || myId !== reqIdRef.current) return;
        setExplanation(out.explanation);
        setIsFallback(out.explanation.includes('unavailable'));
        setStatus('ready');
      },
      () => {
        if (!mountedRef.current || myId !== reqIdRef.current) return;
        setExplainErrorState();
      }
    );
  }, [status]);

  function setExplainErrorState() {
    setErrorMessage('Could not request an explanation.');
    setStatus('error');
  }

  return (
    <ExplainPanel
      status={status}
      explanation={explanation}
      errorMessage={errorMessage}
      isFallback={isFallback}
      canRequest={true}
      onRequest={request}
    />
  );
}

describe('ExplainPanel rendering', () => {
  afterEach(() => cleanup());

  it('renders idle state with an enabled button', () => {
    const { getByText } = render(
      <ExplainPanel status="idle" explanation={null} errorMessage={null} isFallback={false} canRequest={true} onRequest={() => {}} />
    );
    expect(getByText('Explain availability')).toBeTruthy();
  });

  it('disables the button and shows a spinner during loading', () => {
    const { getByText, container } = render(
      <ExplainPanel status="loading" explanation={null} errorMessage={null} isFallback={false} canRequest={true} onRequest={() => {}} />
    );
    expect(getByText('Explaining…')).toBeTruthy();
    const button = container.querySelector('button');
    expect(button?.hasAttribute('disabled')).toBe(true);
  });

  it('shows the explanation text in ready state', () => {
    const { getByText } = render(
      <ExplainPanel status="ready" explanation="Room is free." errorMessage={null} isFallback={false} canRequest={true} onRequest={() => {}} />
    );
    expect(getByText('Room is free.')).toBeTruthy();
  });

  it('marks fallback explanations distinctly', () => {
    const { getByText } = render(
      <ExplainPanel status="ready" explanation="Availability explanation is unavailable." errorMessage={null} isFallback={true} canRequest={true} onRequest={() => {}} />
    );
    expect(getByText('Showing a deterministic fallback. The adapter could not produce an explanation.')).toBeTruthy();
  });

  it('shows an error message in error state', () => {
    const { getByText } = render(
      <ExplainPanel status="error" explanation={null} errorMessage="Invalid request." isFallback={false} canRequest={true} onRequest={() => {}} />
    );
    expect(getByText('Invalid request.')).toBeTruthy();
  });
});

describe('ExplainPanel interaction', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

  it('shows loading and then the explanation after the adapter resolves', async () => {
    const adapter: ExplainAdapter = () =>
      new Promise<ExplainResponse>((resolve) =>
        setTimeout(() => resolve({ explanation: 'Room is free. No overlaps.' }), 500)
      );
    const { getByText, queryByText } = render(<ExplainPanelHarness adapter={adapter} />);
    await act(async () => { fireEvent.click(getByText('Explain availability')); });
    expect(getByText('Explaining…')).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(600); });
    expect(queryByText('Explaining…')).toBeNull();
    expect(getByText('Room is free. No overlaps.')).toBeTruthy();
  });

  it('prevents duplicate requests while loading (only one adapter call)', async () => {
    let calls = 0;
    const adapter: ExplainAdapter = () => {
      calls += 1;
      return new Promise<ExplainResponse>((resolve) => {
        setTimeout(() => resolve({ explanation: 'Room is free.' }), 2000);
      });
    };
    const { getByText } = render(<ExplainPanelHarness adapter={adapter} />);
    await act(async () => { fireEvent.click(getByText('Explain availability')); });
    expect(getByText('Explaining…')).toBeTruthy();
    await act(async () => { fireEvent.click(getByText('Explaining…')); });
    await act(async () => { await vi.advanceTimersByTimeAsync(2100); });
    expect(calls).toBe(1);
  });

  it('discards a stale explanation after the signature changes before resolution', async () => {
    let resolveFirst: (v: ExplainResponse) => void = () => {};
    const adapter: ExplainAdapter = () =>
      new Promise<ExplainResponse>((resolve) => { resolveFirst = resolve; });
    const { getByText, queryByText, rerender } = render(<ExplainPanelHarness adapter={adapter} signature="sigA" />);
    await act(async () => { fireEvent.click(getByText('Explain availability')); });
    expect(getByText('Explaining…')).toBeTruthy();
    // Inputs/currentTime/result change -> signature changes -> request invalidated.
    await act(async () => { rerender(<ExplainPanelHarness adapter={adapter} signature="sigB" />); });
    // Now resolve the old (stale) promise; must be ignored.
    await act(async () => {
      resolveFirst({ explanation: 'STALE_TEXT_IGNORE_ME' });
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(queryByText('STALE_TEXT_IGNORE_ME')).toBeNull();
    expect(queryByText('Explaining…')).toBeNull();
  });

  it('discards a stale explanation after a currentTime change before resolution', async () => {
    let resolveFirst: (v: ExplainResponse) => void = () => {};
    const adapter: ExplainAdapter = () =>
      new Promise<ExplainResponse>((resolve) => { resolveFirst = resolve; });
    const { getByText, queryByText, rerender } = render(
      <ExplainPanelHarness adapter={adapter} signature="room|9:30 AM|10:30 AM|510|true|available" />
    );
    await act(async () => { fireEvent.click(getByText('Explain availability')); });
    // Simulate currentTime change from 510 to 540 -> new signature.
    await act(async () => {
      rerender(<ExplainPanelHarness adapter={adapter} signature="room|9:30 AM|10:30 AM|540|true|available" />);
    });
    await act(async () => {
      resolveFirst({ explanation: 'STALE_FROM_TIME_CHANGE' });
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(queryByText('STALE_FROM_TIME_CHANGE')).toBeNull();
  });
});
