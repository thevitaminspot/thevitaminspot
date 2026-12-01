/** Shared field styles — keep customer and admin forms in sync. */

/** Pointer on all clickable controls; pair with disabled opacity rules. */
export const interactiveControl = "cursor-pointer disabled:cursor-not-allowed";

const controlBase =
  "w-full border border-deep/15 text-sm text-deep placeholder:text-deep/55 transition focus:border-deep/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60";

/** Customer-facing labels (checkout, contact, booking). */
export const formLabel = "block text-xs font-medium text-deep/75";

export const formControl = `mt-1.5 rounded-xl border-deep/12 bg-white/70 px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] ${controlBase} focus:border-deep/35 focus:bg-white focus:shadow-[0_0_0_3px_rgba(11,44,33,0.06)]`;

/** Date/time inputs — keep within mobile viewports (iOS date picker is wide). */
export const formDateControl = `${formControl} box-border max-w-full min-w-0 appearance-none`;

export const formSelect = `${formControl} cursor-pointer`;

export const formTextarea = `${formControl} min-h-36 resize-y`;

export const formError = "text-sm text-deep";

export const formErrorBox =
  "rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700";

const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep";

export const formSubmit = `inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full border border-deep bg-deep px-6 py-3.5 text-[11px] font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_20px_-10px_rgba(11,44,33,0.42)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_12px_26px_-10px_rgba(11,44,33,0.45)] active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55 ${focusRing} ${interactiveControl}`;

export const formSubmitInline = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-deep bg-deep px-6 py-3 text-[11px] font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${focusRing} ${interactiveControl}`;

export const formButtonSecondary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-deep/18 bg-white/80 px-5 py-3 text-[11px] font-medium tracking-[0.16em] text-deep uppercase transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:border-deep/40 hover:bg-white active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${focusRing} ${interactiveControl}`;

export const formButtonGhost = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-deep/20 bg-transparent px-5 py-2.5 text-sm text-deep transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-deep/40 hover:bg-white/70 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 ${focusRing} ${interactiveControl}`;

export const adminButtonPrimary = `${interactiveControl} rounded-lg bg-deep px-4 py-2 text-[11px] tracking-[0.16em] text-cream uppercase transition hover:bg-deep-hover disabled:opacity-50 ${focusRing}`;

export const adminButtonSecondary = `${interactiveControl} rounded-lg border border-deep/15 px-4 py-2 text-[11px] tracking-[0.16em] text-deep uppercase transition hover:bg-tint disabled:opacity-50 ${focusRing}`;

export const adminButtonDanger = `${interactiveControl} rounded-lg border border-red-200 px-4 py-2 text-[11px] tracking-[0.16em] text-red-700 uppercase transition hover:bg-red-50 disabled:opacity-40 ${focusRing}`;

export const adminButtonTab = `${interactiveControl} rounded-lg px-3 py-1.5 text-xs font-medium transition`;

/** Compact admin dashboard fields. */
export const adminFormLabel = formLabel;

export const adminFormControl = `rounded-lg bg-white px-3.5 py-2.5 ${controlBase}`;

/** Stacked admin label + field (includes top margin). */
export const adminFormField = `${adminFormControl} mt-1.5`;

export const adminFormTextarea = `${adminFormControl} min-h-24 resize-y`;

export const adminFormSelect = `${adminFormControl} cursor-pointer`;
