import Link from "next/link";
import type { ComponentProps } from "react";

const styles = {
  primary:
    "border border-deep bg-deep text-cream shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_18px_-10px_rgba(11,44,33,0.45)] hover:-translate-y-[0.5px] hover:bg-deep-hover hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_12px_26px_-10px_rgba(11,44,33,0.42)] focus-visible:outline-deep",
  ghost:
    "border border-deep/18 bg-white/75 text-deep shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:-translate-y-[0.5px] hover:border-deep/40 hover:bg-white hover:shadow-[0_8px_20px_-12px_rgba(11,44,33,0.2)] focus-visible:outline-deep",
  cream:
    "border border-cream bg-cream text-deep shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_8px_22px_-10px_rgba(0,0,0,0.3)] hover:-translate-y-[0.5px] hover:border-tint hover:bg-tint focus-visible:outline-cream",
};

type ButtonProps = {
  href?: string;
  variant?: keyof typeof styles;
  className?: string;
  children: React.ReactNode;
} & ComponentProps<"button">;

export function Button({
  href,
  variant = "primary",
  className = "",
  children,
  ...props
}: ButtonProps) {
  const classes = `inline-flex cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-3.5 text-[11px] font-medium tracking-[0.16em] uppercase transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:translate-y-0 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`;

  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button className={classes} {...props}>
      {children}
    </button>
  );
}
