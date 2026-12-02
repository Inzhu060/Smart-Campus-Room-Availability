import { Sparkles, Loader2, AlertTriangle, Info } from 'lucide-react';

export type ExplainStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ExplainPanelProps {
  status: ExplainStatus;
  explanation: string | null;
  errorMessage: string | null;
  isFallback: boolean;
  canRequest: boolean;
  onRequest: () => void;
}

export function ExplainPanel({
  status,
  explanation,
  errorMessage,
  isFallback,
  canRequest,
  onRequest,
}: ExplainPanelProps) {
  const loading = status === 'loading';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2">
          <Sparkles size={16} className="mt-0.5 shrink-0 text-sky-500" />
          <div>
            <h3 className="text-sm font-semibold text-slate-700">Mock AI explanation</h3>
            <p className="text-xs text-slate-500">
              Optional, illustrative only. The availability result above is authoritative.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRequest}
          disabled={loading || !canRequest}
          aria-busy={loading}
          className={[
            'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400',
            loading || !canRequest
              ? 'cursor-not-allowed bg-slate-100 text-slate-400'
              : 'bg-sky-500 text-white hover:bg-sky-600',
          ].join(' ')}
        >
          {loading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
          {loading ? 'Explaining…' : 'Explain availability'}
        </button>
      </div>

      {status === 'error' && errorMessage && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {status === 'ready' && explanation && (
        <div
          className={[
            'mt-3 flex items-start gap-2 rounded-lg p-3 text-xs',
            isFallback
              ? 'border border-slate-200 bg-slate-50 text-slate-600'
              : 'border border-sky-100 bg-sky-50 text-slate-700',
          ].join(' ')}
        >
          <Info size={14} className="mt-0.5 shrink-0 text-slate-400" />
          <div>
            <p className="leading-relaxed">{explanation}</p>
            {isFallback && (
              <p className="mt-1 font-medium text-slate-500">
                Showing a deterministic fallback. The adapter could not produce an explanation.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
