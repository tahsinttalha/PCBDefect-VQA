import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { SPRING_SNAPPY } from "../../design/motion";
import { useTraceQueryStore } from "../../store/useTraceQueryStore";

export function ToastHost() {
  const { toasts, dismissToast } = useTraceQueryStore();

  return (
    <div
      className="pointer-events-none fixed bottom-24 right-4 z-[60] flex flex-col gap-2 sm:bottom-6 sm:right-6"
      aria-live="polite"
      aria-atomic="false"
    >
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon =
            t.tone === "success"
              ? CheckCircle2
              : t.tone === "error" || t.tone === "warning"
                ? AlertCircle
                : Info;
          const fg =
            t.tone === "success"
              ? "var(--status-clean-fg)"
              : t.tone === "error"
                ? "var(--status-escalate-fg)"
                : t.tone === "warning"
                  ? "var(--status-run-fg)"
                  : "var(--on-surface)";

          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={SPRING_SNAPPY}
              className="pointer-events-auto flex max-w-[340px] items-center gap-2.5 rounded-2xl px-4 py-3 text-[13px] font-medium"
              style={{
                backgroundColor: "var(--surface-container-high)",
                color: "var(--on-surface)",
                boxShadow: "var(--shadow-popover)",
                border: "1px solid var(--outline-variant)",
              }}
            >
              <Icon size={16} strokeWidth={2} style={{ color: fg }} className="shrink-0" />
              <span className="flex-1 leading-snug">{t.message}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(t.id)}
                className="flex h-6 w-6 items-center justify-center rounded-full opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X size={13} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
