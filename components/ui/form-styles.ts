/** Shared field styles — keep customer and admin forms in sync. */

/** Pointer on all clickable controls; pair with disabled opacity rules. */
export const interactiveControl = "cursor-pointer disabled:cursor-not-allowed";

const controlBase =
  "w-full scroll-mt-24 border border-deep/14 text-base sm:text-sm text-deep placeholder:text-deep/45 transition-all duration-200 focus:border-deep/38 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60";

/** Customer-facing labels (checkout, contact, booking). */
export const formLabel = "block text-xs font-medium text-deep/75";

export const formControl = `mt-1.5 rounded-xl bg-cream/45 px-4 py-3 shadow-[inset_0_1px_2px_rgba(11,44,33,0.03)] ${controlBase} hover:border-deep/24 focus:bg-white focus:shadow-[0_0_0_3px_rgba(11,44,33,0.06)]`;

/** Date/time inputs — keep within mobile viewports (iOS date picker is wide). */
export const formDateControl = `${formControl} box-border max-w-full min-w-0 appearance-none`;

export const formSelect = `${formControl} cursor-pointer`;

export const formTextarea = `${formControl} min-h-36 resize-y`;

export const formError = "text-sm text-deep";

export const formErrorBox =
  "rounded-2xl border border-red-200/80 bg-red-50/90 p-3.5 text-xs text-red-700";

const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep";

const motionButton = "transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]";

export const formSubmit = `inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full border border-deep bg-deep px-6 py-3.5 text-[11px] font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_20px_-10px_rgba(11,44,33,0.42)] ${motionButton} hover:-translate-y-[0.5px] hover:bg-deep-hover hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_12px_26px_-10px_rgba(11,44,33,0.45)] active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55 ${focusRing} ${interactiveControl}`;

export const formSubmitInline = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-deep bg-deep px-6 py-3 text-[11px] font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_16px_-10px_rgba(11,44,33,0.38)] ${motionButton} hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${focusRing} ${interactiveControl}`;

export const formButtonSecondary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-deep/16 bg-ivory px-5 py-3 text-[11px] font-medium tracking-[0.16em] text-deep uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] ${motionButton} hover:-translate-y-[0.5px] hover:border-deep/38 hover:bg-white active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${focusRing} ${interactiveControl}`;

export const formButtonGhost = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-deep/18 bg-transparent px-5 py-2.5 text-sm text-deep ${motionButton} hover:border-deep/38 hover:bg-ivory active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 ${focusRing} ${interactiveControl}`;

export const formButtonDanger = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-red-800 bg-red-800 px-5 py-3 text-[11px] font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] ${motionButton} hover:-translate-y-[0.5px] hover:bg-red-900 active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${focusRing} ${interactiveControl}`;

export const adminButtonPrimary = `${interactiveControl} inline-flex items-center justify-center gap-1.5 rounded-full border border-deep bg-deep px-4 py-2 text-[11px] font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_16px_-10px_rgba(11,44,33,0.4)] ${motionButton} hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 ${focusRing}`;

export const adminButtonSecondary = `${interactiveControl} inline-flex items-center justify-center gap-1.5 rounded-full border border-deep/15 bg-ivory px-4 py-2 text-[11px] font-medium tracking-[0.16em] text-deep uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] ${motionButton} hover:border-deep/35 hover:bg-white active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 ${focusRing}`;

export const adminButtonDanger = `${interactiveControl} inline-flex items-center justify-center gap-1.5 rounded-full border border-red-200/90 bg-ivory px-4 py-2 text-[11px] font-medium tracking-[0.16em] text-red-700 uppercase ${motionButton} hover:border-red-300 hover:bg-red-50 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 ${focusRing}`;

export const adminButtonTab = `${interactiveControl} rounded-full px-3.5 py-1.5 text-xs font-medium ${motionButton} active:scale-[0.97]`;

/** Compact admin dashboard fields. */
export const adminFormLabel = formLabel;

export const adminFormControl = `rounded-xl bg-cream/45 px-3.5 py-2.5 shadow-[inset_0_1px_2px_rgba(11,44,33,0.03)] ${controlBase} hover:border-deep/24 focus:bg-white focus:shadow-[0_0_0_3px_rgba(11,44,33,0.06)]`;

/** Stacked admin label + field (includes top margin). */
export const adminFormField = `${adminFormControl} mt-1.5`;

export const adminFormTextarea = `${adminFormControl} min-h-24 resize-y`;

export const adminFormSelect = `${adminFormControl} cursor-pointer`;
