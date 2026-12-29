"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser, Maximize2, Minimize2, RotateCcw, Trash2 } from "lucide-react";

const COLORS = ["#0f172a", "#0f766e", "#2563eb", "#dc2626", "#d97706", "#7c3aed"];

export function Whiteboard() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState("#0f172a");
  const [size, setSize] = useState(4);
  const [eraser, setEraser] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHistory([canvas.toDataURL()]);
  }, []);

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function startDraw(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = eraser ? "#ffffff" : color;
    ctx.lineWidth = eraser ? size * 3 : size;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    setDrawing(true);
  }

  function moveDraw(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function endDraw() {
    if (!drawing) return;
    setDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      setHistory((prev) => [...prev.slice(-14), canvas.toDataURL()]);
    }
  }

  function undo() {
    if (history.length <= 1) return;
    const next = history.slice(0, -1);
    const prevUrl = next[next.length - 1];
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !prevUrl) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = prevUrl;
    setHistory(next);
  }

  function clearBoard() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHistory((prev) => [...prev.slice(-14), canvas.toDataURL()]);
  }

  return (
    <div
      className={`bg-nest-surface border border-nest-line rounded-[18px] p-4 flex flex-col gap-3 ${
        expanded ? "fixed inset-4 z-50 shadow-2xl" : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold uppercase tracking-wider text-nest-muted">
          Family Whiteboard
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setColor(c);
                setEraser(false);
              }}
              className={`w-6 h-6 rounded-full border-2 ${
                !eraser && color === c ? "border-nest-text scale-110" : "border-transparent"
              }`}
              style={{ backgroundColor: c }}
              aria-label={`Color ${c}`}
            />
          ))}
          <button
            type="button"
            onClick={() => setEraser((e) => !e)}
            className={`min-h-[32px] px-2 rounded-lg border text-xs flex items-center gap-1 ${
              eraser ? "bg-nest-green text-nest-accent border-nest-accent" : "border-nest-line"
            }`}
            title="Eraser"
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>
          <select
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="min-h-[32px] px-1.5 rounded-lg border border-nest-line bg-nest-paper text-xs"
            aria-label="Pen size"
          >
            <option value={2}>Fine</option>
            <option value={4}>Med</option>
            <option value={8}>Bold</option>
          </select>
          <button
            type="button"
            onClick={undo}
            className="min-h-[32px] px-2 rounded-lg border border-nest-line text-xs"
            title="Undo"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={clearBoard}
            className="min-h-[32px] px-2 rounded-lg border border-nest-line text-xs hover:bg-nest-rose"
            title="Clear"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="min-h-[32px] px-2 rounded-lg border border-nest-line text-xs"
            title={expanded ? "Minimize" : "Expand"}
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={800}
        height={420}
        onPointerDown={startDraw}
        onPointerMove={moveDraw}
        onPointerUp={endDraw}
        onPointerCancel={endDraw}
        className={`w-full rounded-xl border border-nest-line bg-white touch-none cursor-crosshair ${
          expanded ? "flex-1" : "h-48"
        }`}
      />
    </div>
  );
}
