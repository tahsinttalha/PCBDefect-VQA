import { useRef, useState } from "react";
import { motion } from "motion/react";
import { ArrowUp, Images, Plus, X } from "lucide-react";
import { SPRING_SNAPPY } from "../../design/motion";
import type { SourceDomain } from "../../data/taxonomy";
import { STARTER_PRESETS } from "../../data/demoPresets";
import { useTraceQueryStore } from "../../store/useTraceQueryStore";

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

function inferSourceFromFilename(name: string): SourceDomain {
  const low = name.toLowerCase();
  if (low.includes("pku")) return "PKU-Market-PCB";
  if (low.includes("deep")) return "DeepPCB";
  if (low.includes("soldef") || low.includes("win_")) return "SolDef_AI";
  return "Amazon-VisA";
}

export function validateAndReadFiles(
  fileList: FileList | File[],
  onError: (msg: string) => void
): Promise<Array<{ file: File; dataUrl: string; source: SourceDomain }>> {
  const files = Array.from(fileList);
  const reads: Promise<{ file: File; dataUrl: string; source: SourceDomain } | null>[] = files.map(
    (file) =>
      new Promise((resolve) => {
        if (!ALLOWED_TYPES.has(file.type)) {
          onError(`Unsupported file "${file.name}". Please use PNG, JPG, or WebP.`);
          resolve(null);
          return;
        }
        if (file.size > MAX_BYTES) {
          onError(`"${file.name}" exceeds the 15 MB upload limit.`);
          resolve(null);
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => {
          onError(`Could not read "${file.name}". The file may be corrupted.`);
          resolve(null);
        };
        reader.onload = () => {
          if (typeof reader.result === "string") {
            resolve({ file, dataUrl: reader.result, source: inferSourceFromFilename(file.name) });
          } else {
            resolve(null);
          }
        };
        reader.readAsDataURL(file);
      })
  );
  return Promise.all(reads).then((arr) => arr.filter((x): x is NonNullable<typeof x> => x !== null));
}

interface FloatingComposerProps {
  docked: boolean;
  onDropComplete?: () => void;
}

export function FloatingComposer({ docked, onDropComplete }: FloatingComposerProps) {
  const { runCustomUploads, runPreset, injectBatch, pushToast } = useTraceQueryStore();
  const [note, setNote] = useState("");
  const [staged, setStaged] = useState<Array<{ file: File; dataUrl: string; source: SourceDomain }>>([]);
  const [dragOver, setDragOver] = useState(false);

  const singleInputRef = useRef<HTMLInputElement>(null);
  const batchInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const ok = await validateAndReadFiles(fileList, (m) => pushToast(m, "error"));
    if (ok.length > 0) setStaged((prev) => [...prev, ...ok]);
  };

  const handleSubmit = async () => {
    if (staged.length > 0) {
      const payload = staged;
      const noteText = note;
      setStaged([]);
      setNote("");
      await runCustomUploads(payload, noteText);
      return;
    }

    const q = note.trim().toLowerCase();
    if (!q) {
      // Quick default: run VisA Clean early-stop starter
      setNote("");
      await runPreset(STARTER_PRESETS[0]);
      return;
    }

    setNote("");
    if (q.includes("batch")) {
      await injectBatch(q.includes("12") ? 12 : 8);
    } else if (q.includes("deep")) {
      await runPreset(STARTER_PRESETS[2], note);
    } else if (q.includes("pku") || q.includes("collapse")) {
      await runPreset(STARTER_PRESETS[3], note);
    } else if (q.includes("soldef") || q.includes("contra")) {
      await runPreset(STARTER_PRESETS[4], note);
    } else if (q.includes("macro") || q.includes("defect")) {
      await runPreset(STARTER_PRESETS[1], note);
    } else {
      await runPreset(STARTER_PRESETS[0], note);
    }
  };

  return (
    <motion.div
      layout
      layoutId="tq-floating-composer"
      transition={SPRING_SNAPPY}
      className="w-full max-w-3xl mx-auto"
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        e.stopPropagation();
        setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragOver(false);
        onDropComplete?.();
        void handleFiles(e.dataTransfer.files);
      }}
    >
      <div
        className="rounded-[28px] px-3 py-2.5 transition-colors"
        style={{
          backgroundColor: dragOver ? "var(--surface-container-high)" : "var(--surface-container)",
          boxShadow: "var(--shadow-composer)",
          border: dragOver ? "1px dashed var(--accent-subtle)" : "1px solid var(--outline-variant)",
        }}
      >
        {/* Staged upload previews */}
        {staged.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2 px-1 pt-1">
            {staged.map((item, idx) => (
              <div
                key={`${item.file.name}-${idx}`}
                className="flex items-center gap-2 rounded-2xl px-2 py-1 text-[12px]"
                style={{
                  backgroundColor: "var(--surface)",
                  border: "1px solid var(--outline-variant)",
                }}
              >
                <img
                  src={item.dataUrl}
                  alt={item.file.name}
                  className="h-7 w-7 rounded-lg object-cover"
                />
                <span className="max-w-[140px] truncate font-medium">{item.file.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${item.file.name}`}
                  onClick={() => setStaged((prev) => prev.filter((_, i) => i !== idx))}
                  className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-[var(--surface-container)] cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-end gap-2">
          {/* Hidden file inputs */}
          <input
            ref={singleInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              void handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <input
            ref={batchInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleFiles(e.target.files);
              e.target.value = "";
            }}
          />

          <button
            type="button"
            aria-label="Attach PCB image"
            onClick={() => singleInputRef.current?.click()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
            style={{ color: "var(--on-surface-variant)" }}
          >
            <Plus size={19} strokeWidth={1.85} />
          </button>

          <button
            type="button"
            aria-label="Batch upload PCB images"
            title="Batch upload (PNG, JPG, WebP · max 15 MB each)"
            onClick={() => batchInputRef.current?.click()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
            style={{ color: "var(--on-surface-variant)" }}
          >
            <Images size={17} strokeWidth={1.75} />
          </button>

          <textarea
            rows={1}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              docked
                ? "Drop PCB image or note…"
                : "Upload a PCB image or note…"
            }
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            className="max-h-28 flex-1 resize-none bg-transparent py-2.5 text-[14px] sm:text-[14.5px] leading-[1.4] outline-none placeholder:text-[var(--on-surface-variant)] overflow-y-auto"
            style={{ color: "var(--on-surface)" }}
          />

          <button
            type="button"
            aria-label="Run inspection"
            onClick={() => void handleSubmit()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 cursor-pointer"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--accent-on)",
            }}
          >
            <ArrowUp size={18} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {docked && (
        <p
          className="mt-1.5 text-center text-[11px]"
          style={{ color: "var(--on-surface-variant)" }}
        >
          PNG, JPG, or WebP up to 15 MB · Enter to inspect · Shift+Enter for new line
        </p>
      )}
    </motion.div>
  );
}
