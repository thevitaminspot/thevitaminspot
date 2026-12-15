"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { interactiveControl } from "@/components/ui/form-styles";

export function CopyOrderNumber({ orderNumber }: { orderNumber: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(orderNumber);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      /* Clipboard API unavailable */
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={copied ? "Order number copied" : `Copy order number ${orderNumber}`}
      className={`${interactiveControl} inline-flex items-center gap-1.5 rounded-full border border-deep/12 bg-ivory px-3 py-1.5 text-xs font-medium text-deep/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-all duration-200 hover:border-deep/30 hover:bg-white hover:text-deep active:scale-[0.97]`}
    >
      <span className="font-mono tracking-tight">{orderNumber}</span>
      {copied ? (
        <Check className="size-3.5 text-sage" aria-hidden />
      ) : (
        <Copy className="size-3.5 text-deep/45" aria-hidden />
      )}
    </button>
  );
}
