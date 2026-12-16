"use client";

import { Check, X } from "lucide-react";

export interface ToastMessage {
  id: number;
  text: string;
  tone: "success" | "error";
}

export function Toast({ toast }: { toast: ToastMessage | null }) {
  return (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 top-5 z-50 flex justify-center px-4">
      {toast && (
        <div
          key={toast.id}
          className="glass animate-toast-in flex items-center gap-2 rounded-full px-4 py-2 text-sm text-champagne-50"
          data-testid="toast"
        >
          {toast.tone === "success" ? (
            <Check className="h-4 w-4 text-emerald-300" aria-hidden />
          ) : (
            <X className="h-4 w-4 text-rose-300" aria-hidden />
          )}
          {toast.text}
        </div>
      )}
    </div>
  );
}
