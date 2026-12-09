import type { RiskResult } from './framingham';

export const cardClass =
  'rounded-xl border border-line bg-surface p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)]';
export const noteClass =
  'mt-0 mb-5 rounded-lg bg-tint px-3 py-2.5 text-[0.85rem] text-muted';
export const headingClass = 'm-0 text-[1.2rem] font-bold text-ink';

export const inputClass =
  'w-full rounded-md border border-line-soft px-2.5 py-2 text-[0.95rem] focus:border-brand focus:outline-none focus:ring-[3px] focus:ring-brand/15';
export const fieldClass = 'm-0 flex flex-col gap-1.5 border-none p-0';
export const fieldLabel = 'text-[0.82rem] font-semibold text-ink-soft';
export const radioRow = 'flex gap-[1.1rem] pt-1';
export const radioLabel = 'flex items-center gap-1.5 text-[0.9rem] text-ink-soft';

// Buttons: btnBase is layout only, combined with exactly one colour variant.
// The variants must not be mixed: with Tailwind, when two classes set the same
// property (e.g. bg-surface and bg-brand) the one later in the generated CSS
// wins, not the one later in className, which made the primary button white
// with white text.
export const btnBase =
  'cursor-pointer rounded-lg border px-[1.4rem] py-2.5 text-[0.95rem] font-semibold';
export const btnPrimary = 'border-brand bg-brand text-white hover:bg-brand-dark';
// Small spinning ring for buttons and status lines (still for reduced motion).
export const spinnerClass =
  'inline-block size-[0.9em] shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent align-[-0.1em] motion-reduce:animate-none';
export const btnSecondary = 'border-line-soft bg-surface text-ink-soft hover:bg-tint';

// Background + text colour per risk level, as literal strings so Tailwind's
// scanner keeps them. White text is too faint on the yellow, so Moderate uses
// dark text (6.2:1); the others use white (5:1 or more).
export const levelBadge: Record<RiskResult['level'], string> = {
  Low: 'bg-risk-low text-white',
  Moderate: 'bg-risk-moderate text-ink',
  High: 'bg-risk-high text-white',
};
