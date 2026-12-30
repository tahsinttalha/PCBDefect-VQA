import { useState } from "react";
import { GRID_9, type GridCell } from "../../data/taxonomy";

interface PcbGridCanvasProps {
  imageUrl: string;
  alt: string;
  activeCells: readonly GridCell[];
  showGrid: boolean;
  showLabels?: boolean;
  compact?: boolean;
  interactiveZoom?: boolean;
  onToggleCell?: (cell: GridCell) => void;
}

export function PcbGridCanvas({
  imageUrl,
  alt,
  activeCells,
  showGrid,
  showLabels = false,
  compact = false,
  interactiveZoom = false,
  onToggleCell,
}: PcbGridCanvasProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });

  const onPointerDown = (e: React.PointerEvent) => {
    if (!interactiveZoom || zoom <= 1) return;
    setDragging(true);
    setOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    setPan({ x: e.clientX - origin.x, y: e.clientY - origin.y });
  };

  const onPointerUp = () => {
    setDragging(false);
  };

  return (
    <div className="flex flex-col gap-2">
      <div
        className={`relative overflow-hidden select-none ${compact ? "rounded-xl" : "rounded-2xl"}`}
        style={{
          backgroundColor: "var(--surface-container-highest)",
          aspectRatio: "1 / 1",
          cursor: interactiveZoom && zoom > 1 ? (dragging ? "grabbing" : "grab") : "default",
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={
          interactiveZoom
            ? (e) => {
                e.preventDefault();
                const delta = e.deltaY < 0 ? 0.25 : -0.25;
                setZoom((z) => {
                  const next = Math.min(3.5, Math.max(1, Number((z + delta).toFixed(2))));
                  if (next === 1) setPan({ x: 0, y: 0 });
                  return next;
                });
              }
            : undefined
        }
      >
        <div
          className="relative h-full w-full transition-transform duration-150 ease-out"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "center center",
          }}
        >
          <img
            src={imageUrl}
            alt={alt}
            draggable={false}
            className="h-full w-full object-cover"
          />

          {showGrid && (
            <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
              {GRID_9.map((cell) => {
                const active = activeCells.includes(cell);
                const interactive = Boolean(onToggleCell);
                const Tag = interactive ? "button" : "div";
                return (
                  <Tag
                    key={cell}
                    {...(interactive
                      ? {
                          type: "button" as const,
                          onClick: (ev: React.MouseEvent) => {
                            ev.stopPropagation();
                            onToggleCell?.(cell);
                          },
                          "aria-label": `Toggle grid cell ${cell}`,
                          "aria-pressed": active,
                        }
                      : {})}
                    className={`relative flex items-center justify-center border transition-colors ${
                      interactive ? "cursor-pointer hover:bg-white/15" : ""
                    }`}
                    style={{
                      borderColor: "rgba(255, 255, 255, 0.36)",
                      backgroundColor: active ? "rgba(29, 78, 216, 0.28)" : "transparent",
                      boxShadow: active ? "inset 0 0 0 1.5px rgba(147, 197, 253, 0.9)" : "none",
                    }}
                  >
                    {showLabels && (
                      <span
                        className="rounded px-1.5 py-0.5 text-[9.5px] font-medium leading-none tracking-tight text-center"
                        style={{
                          backgroundColor: active
                            ? "rgba(24, 26, 31, 0.86)"
                            : "rgba(24, 26, 31, 0.56)",
                          color: "#F8FAFC",
                        }}
                      >
                        {cell.replace("-", " ")}
                      </span>
                    )}
                  </Tag>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {interactiveZoom && (
        <div className="flex items-center justify-between text-[12px]" style={{ color: "var(--on-surface-variant)" }}>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setZoom((z) => {
                  const next = Math.max(1, Number((z - 0.5).toFixed(2)));
                  if (next === 1) setPan({ x: 0, y: 0 });
                  return next;
                })
              }
              className="rounded-full px-2.5 py-1 font-medium transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
              style={{ backgroundColor: "var(--surface-container)", color: "var(--on-surface)" }}
            >
              −
            </button>
            <span className="font-mono tabular-nums w-11 text-center">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.5).toFixed(2))))}
              className="rounded-full px-2.5 py-1 font-medium transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
              style={{ backgroundColor: "var(--surface-container)", color: "var(--on-surface)" }}
            >
              +
            </button>
          </div>
          {zoom > 1 && (
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="rounded-full px-2.5 py-1 text-[11.5px] font-medium hover:bg-[var(--surface-container-high)] cursor-pointer"
              style={{ color: "var(--on-surface)" }}
            >
              Reset view
            </button>
          )}
        </div>
      )}
    </div>
  );
}
