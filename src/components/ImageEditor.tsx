import { useState, useRef, useEffect } from "react";
import {
  ChevronDown, ChevronUp, Sun, Contrast, Droplet, Disc,
  Circle, Square, Maximize2, Wand2, Palette,
  RotateCcw, Check, X, Loader2, Sparkles, Crop, Zap,
  MousePointerClick,
} from "lucide-react";
import { useI18n } from "@/i18n/I18nContext";

export interface FilterState {
  brightness: number;
  contrast: number;
  saturate: number;
  blur: number;
  grayscale: number;
  sepia: number;
  invert: number;
  hueRotate: number;
}

const DEFAULT_FILTERS: FilterState = {
  brightness: 100, contrast: 100, saturate: 100, blur: 0,
  grayscale: 0, sepia: 0, invert: 0, hueRotate: 0,
};

type ShapeType = "original" | "circle" | "rounded" | "oval";
type EditorTab = "filters" | "shape" | "ai";
type AiTool = "remove-bg" | "magic-wand" | "sharpen";

interface ImageEditorProps {
  imageSrc: string;
  onSave: (editedSrc: string) => void;
  onCancel: () => void;
}

const PRESETS = [
  { name: "Original", icon: RotateCcw, filters: DEFAULT_FILTERS },
  { name: "B&W", icon: Contrast, filters: { ...DEFAULT_FILTERS, grayscale: 100, contrast: 120 } },
  { name: "Vintage", icon: Palette, filters: { ...DEFAULT_FILTERS, sepia: 60, contrast: 110, saturate: 80 } },
  { name: "Vivid", icon: Sun, filters: { ...DEFAULT_FILTERS, saturate: 180, contrast: 115, brightness: 105 } },
  { name: "Cool", icon: Droplet, filters: { ...DEFAULT_FILTERS, hueRotate: 30, saturate: 120, brightness: 105 } },
  { name: "Warm", icon: Sun, filters: { ...DEFAULT_FILTERS, hueRotate: -20, saturate: 130, sepia: 20 } },
  { name: "Soft", icon: Disc, filters: { ...DEFAULT_FILTERS, blur: 2, saturate: 90, brightness: 108 } },
  { name: "Dramatic", icon: Contrast, filters: { ...DEFAULT_FILTERS, contrast: 150, saturate: 130, brightness: 95 } },
];

const SLIDERS: { key: keyof FilterState; label: string; min: number; max: number; step: number; icon: typeof Sun }[] = [
  { key: "brightness", label: "Brightness", min: 50, max: 150, step: 1, icon: Sun },
  { key: "contrast", label: "Contrast", min: 50, max: 150, step: 1, icon: Contrast },
  { key: "saturate", label: "Saturation", min: 0, max: 200, step: 1, icon: Droplet },
  { key: "blur", label: "Blur", min: 0, max: 8, step: 0.5, icon: Disc },
  { key: "grayscale", label: "Grayscale", min: 0, max: 100, step: 1, icon: Contrast },
  { key: "sepia", label: "Sepia", min: 0, max: 100, step: 1, icon: Palette },
  { key: "hueRotate", label: "Hue", min: -180, max: 180, step: 5, icon: Zap },
];

function buildFilterString(f: FilterState): string {
  const parts: string[] = [];
  if (f.brightness !== 100) parts.push(`brightness(${f.brightness}%)`);
  if (f.contrast !== 100) parts.push(`contrast(${f.contrast}%)`);
  if (f.saturate !== 100) parts.push(`saturate(${f.saturate}%)`);
  if (f.blur > 0) parts.push(`blur(${f.blur}px)`);
  if (f.grayscale > 0) parts.push(`grayscale(${f.grayscale}%)`);
  if (f.sepia > 0) parts.push(`sepia(${f.sepia}%)`);
  if (f.invert > 0) parts.push(`invert(${f.invert}%)`);
  if (f.hueRotate !== 0) parts.push(`hue-rotate(${f.hueRotate}deg)`);
  return parts.join(" ") || "none";
}

function renderToCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  filters: FilterState,
  shape: ShapeType
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Use the image's natural size for quality
  const w = Math.min(img.naturalWidth, 1200);
  const h = Math.round((img.naturalHeight / img.naturalWidth) * w);

  // Only resize if dimensions changed (prevents flicker)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }

  ctx.clearRect(0, 0, w, h);
  ctx.save();

  // Shape clipping
  if (shape === "circle") {
    const r = Math.min(w, h) / 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    ctx.clip();
  } else if (shape === "rounded") {
    const r = Math.min(w, h) * 0.15;
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(w - r, 0);
    ctx.quadraticCurveTo(w, 0, w, r);
    ctx.lineTo(w, h - r);
    ctx.quadraticCurveTo(w, h, w - r, h);
    ctx.lineTo(r, h);
    ctx.quadraticCurveTo(0, h, 0, h - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.closePath();
    ctx.clip();
  } else if (shape === "oval") {
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.clip();
  }

  // Apply filters
  const filterStr = buildFilterString(filters);
  if (filterStr !== "none") ctx.filter = filterStr;
  ctx.drawImage(img, 0, 0, w, h);
  ctx.restore();
}

function colorDist(
  r1: number, g1: number, b1: number,
  r2: number, g2: number, b2: number
): number {
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

async function removeBackgroundClientSide(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const W = Math.min(img.naturalWidth, 800);
      const H = Math.round((img.naturalHeight / img.naturalWidth) * W);
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("No context")); return; }

      ctx.drawImage(img, 0, 0, W, H);
      const imageData = ctx.getImageData(0, 0, W, H);
      const d = imageData.data;

      // 1. Detect background colour by sampling border pixels
      const edgeSamples: { r: number; g: number; b: number }[] = [];
      const sampleStep = 4;
      for (let x = 0; x < W; x += sampleStep) {
        edgeSamples.push({ r: d[0 + x * 4], g: d[1 + x * 4], b: d[2 + x * 4] }); // top
        const i = ((H - 1) * W + x) * 4;
        edgeSamples.push({ r: d[i], g: d[i + 1], b: d[i + 2] }); // bottom
      }
      for (let y = 0; y < H; y += sampleStep) {
        const i = y * W * 4;
        edgeSamples.push({ r: d[i], g: d[i + 1], b: d[i + 2] }); // left
        const j = (y * W + (W - 1)) * 4;
        edgeSamples.push({ r: d[j], g: d[j + 1], b: d[j + 2] }); // right
      }

      // Find the most common edge colour (median for robustness)
      edgeSamples.sort((a, b) => (a.r + a.g + a.b) - (b.r + b.g + b.b));
      const median = edgeSamples[Math.floor(edgeSamples.length / 2)];
      const bgR = median.r, bgG = median.g, bgB = median.b;

      // 2. Adaptive flood-fill from all edges
      //    Only pixels connected to the edge AND similar to edge colour become transparent
      const tolerance = 35; // colour distance threshold
      const visited = new Uint8Array(W * H);
      const stack: [number, number][] = [];
      const push = (x: number, y: number) => {
        if (x < 0 || x >= W || y < 0 || y >= H) return;
        const idx = y * W + x;
        if (visited[idx]) return;
        visited[idx] = 1;
        stack.push([x, y]);
      };

      // Seed from all border pixels
      for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
      for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }

      while (stack.length > 0) {
        const [x, y] = stack.pop()!;
        const i = (y * W + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2];

        const dist = colorDist(r, g, b, bgR, bgG, bgB);

        if (dist <= tolerance) {
          // This is background — make transparent with feathering
          const alpha = Math.min(255, Math.max(0, Math.round((dist / tolerance) * 255)));
          d[i + 3] = 255 - alpha; // invert: closer to bg = more transparent

          // Expand to neighbours
          push(x + 1, y);
          push(x - 1, y);
          push(x, y + 1);
          push(x, y - 1);
        }
        // else: this pixel is part of the subject — leave it opaque
      }

      ctx.putImageData(imageData, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = reject;
    img.src = src;
  });
}

/** Click-to-remove: flood-fill starting at (x,y), removing connected pixels similar to the seed colour */
function magicWandRemove(
  canvas: HTMLCanvasElement,
  startX: number,
  startY: number,
  tolerance: number
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const imageData = ctx.getImageData(0, 0, W, H);
  const d = imageData.data;

  // Seed colour
  const seedIdx = (startY * W + startX) * 4;
  const seedR = d[seedIdx];
  const seedG = d[seedIdx + 1];
  const seedB = d[seedIdx + 2];

  const visited = new Uint8Array(W * H);
  const stack: [number, number][] = [[startX, startY]];

  while (stack.length > 0) {
    const [x, y] = stack.pop()!;
    if (x < 0 || x >= W || y < 0 || y >= H) continue;
    const idx = y * W + x;
    if (visited[idx]) continue;
    visited[idx] = 1;

    const i = idx * 4;
    const dist = colorDist(d[i], d[i + 1], d[i + 2], seedR, seedG, seedB);

    if (dist <= tolerance) {
      d[i + 3] = 0; // transparent
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

/** Unsharp mask sharpening — improves edge quality for DTF printing */
function applySharpen(canvas: HTMLCanvasElement, amount: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;

  const origData = ctx.getImageData(0, 0, W, H);
  const orig = new Uint8ClampedArray(origData.data);
  const blurred = new Uint8ClampedArray(orig.length);

  // Simple 3x3 box blur
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0, a = 0, count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < W && ny >= 0 && ny < H) {
            const i = (ny * W + nx) * 4;
            r += orig[i]; g += orig[i + 1]; b += orig[i + 2]; a += orig[i + 3];
            count++;
          }
        }
      }
      const i = (y * W + x) * 4;
      blurred[i] = r / count;
      blurred[i + 1] = g / count;
      blurred[i + 2] = b / count;
      blurred[i + 3] = a / count;
    }
  }

  // Unsharp mask: orig + (orig - blurred) * amount
  for (let i = 0; i < orig.length; i += 4) {
    origData.data[i] = Math.min(255, Math.max(0, Math.round(orig[i] + (orig[i] - blurred[i]) * amount)));
    origData.data[i + 1] = Math.min(255, Math.max(0, Math.round(orig[i + 1] + (orig[i + 1] - blurred[i + 1]) * amount)));
    origData.data[i + 2] = Math.min(255, Math.max(0, Math.round(orig[i + 2] + (orig[i + 2] - blurred[i + 2]) * amount)));
    // preserve alpha
  }

  ctx.putImageData(origData, 0, 0);
}

export default function ImageEditor({ imageSrc, onSave, onCancel }: ImageEditorProps) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<EditorTab>("filters");
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [shape, setShape] = useState<ShapeType>("original");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMode, setAiMode] = useState<AiTool>("remove-bg");
  const [magicTolerance, setMagicTolerance] = useState(30);
  const [wandActive, setWandActive] = useState(false);
  const [sharpenAmount, setSharpenAmount] = useState(1.2);
  const [error, setError] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [ready, setReady] = useState(false);

  // Load image once
  useEffect(() => {
    setReady(false);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imgRef.current = img;
      setReady(true);
    };
    img.src = imageSrc;
  }, [imageSrc]);

  // Redraw canvas whenever filters/shape change
  useEffect(() => {
    if (!ready || !imgRef.current || !canvasRef.current) return;
    renderToCanvas(canvasRef.current, imgRef.current, filters, shape);
  }, [ready, filters, shape]);

  const updateFilter = (key: keyof FilterState, value: number) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    if (!canvasRef.current) return;
    onSave(canvasRef.current.toDataURL("image/png"));
  };

  const loadResultIntoCanvas = (dataUrl: string) => {
    const newImg = new Image();
    newImg.crossOrigin = "anonymous";
    newImg.onload = () => {
      imgRef.current = newImg;
      renderToCanvas(canvasRef.current!, newImg, filters, shape);
    };
    newImg.src = dataUrl;
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!wandActive || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    magicWandRemove(canvas, x, y, magicTolerance);
    loadResultIntoCanvas(canvas.toDataURL("image/png"));
    setWandActive(false);
  };

  const handleSharpen = () => {
    if (!canvasRef.current || !imgRef.current) return;
    setAiLoading(true);
    setError("");
    try {
      // Render fresh without CSS filters so we sharpen the actual pixels
      renderToCanvas(canvasRef.current, imgRef.current, DEFAULT_FILTERS, shape);
      applySharpen(canvasRef.current, sharpenAmount);
      loadResultIntoCanvas(canvasRef.current.toDataURL("image/png"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Processing failed");
    } finally {
      setAiLoading(false);
    }
  };

  const handleAiEdit = async () => {
    if (!imgRef.current || !canvasRef.current) return;
    setAiLoading(true);
    setError("");
    try {
      if (aiMode === "remove-bg") {
        const result = await removeBackgroundClientSide(canvasRef.current.toDataURL("image/png"));
        loadResultIntoCanvas(result);
      }
      // magic-wand and sharpen are handled by their own dedicated handlers
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI edit failed. Try again.");
    } finally {
      setAiLoading(false);
    }
  };

  const tabs: { id: EditorTab; label: string; icon: typeof Sun }[] = [
    { id: "filters", label: t("editorTabFilters"), icon: Palette },
    { id: "shape", label: t("editorTabShape"), icon: Crop },
    { id: "ai", label: t("editorTabAi"), icon: Sparkles },
  ];

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      {/* Preview */}
      <div className="p-4 flex justify-center bg-gray-50">
        <div className={`relative max-w-[200px] max-h-[200px] ${wandActive ? "cursor-crosshair ring-2 ring-[#3B82F6] rounded-lg" : ""}`}>
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="max-w-full max-h-[200px] rounded-lg shadow-sm"
            style={{ objectFit: "contain" }}
          />
          {aiLoading && (
            <div className="absolute inset-0 bg-white/80 flex items-center justify-center rounded-lg">
              <Loader2 className="w-6 h-6 animate-spin text-[#3B82F6]" />
            </div>
          )}
          {wandActive && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="bg-[#3B82F6] text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-lg">
                Click to remove
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex gap-2 p-3 border-b border-gray-100">
        <button onClick={handleSave} className="flex-1 h-9 bg-[#3B82F6] text-white rounded-lg text-sm font-semibold hover:bg-blue-600 transition-colors flex items-center justify-center gap-1.5">
          <Check className="w-3.5 h-3.5" /> Apply
        </button>
        <button onClick={onCancel} className="flex-1 h-9 bg-gray-100 text-gray-600 rounded-lg text-sm font-semibold hover:bg-gray-200 transition-colors flex items-center justify-center gap-1.5">
          <X className="w-3.5 h-3.5" /> Cancel
        </button>
      </div>

      {/* Collapsible toggle */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Wand2 className="w-4 h-4 text-[#3B82F6]" />
          <span className="text-sm font-semibold text-[#1A1A1A]">Edit Image</span>
          <span className="text-xs text-gray-400">Filters, shape & AI tools</span>
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
      </button>

      {/* Expanded panel */}
      {expanded && (
        <div className="border-t border-gray-100 animate-fade-in">
          {/* Tabs */}
          <div className="flex border-b border-gray-100">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold transition-colors ${
                  activeTab === tab.id
                    ? "text-[#3B82F6] border-b-2 border-[#3B82F6] bg-blue-50/30"
                    : "text-gray-500 hover:text-[#1A1A1A]"
                }`}
              >
                <tab.icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-4 space-y-4">
            {/* ---- FILTERS ---- */}
            {activeTab === "filters" && (
              <div className="space-y-4 animate-fade-in">
                {/* Presets */}
                <div className="grid grid-cols-4 gap-2">
                  {PRESETS.map((preset) => {
                    const active =
                      filters.brightness === preset.filters.brightness &&
                      filters.contrast === preset.filters.contrast &&
                      filters.saturate === preset.filters.saturate &&
                      filters.blur === preset.filters.blur &&
                      filters.grayscale === preset.filters.grayscale &&
                      filters.sepia === preset.filters.sepia &&
                      filters.hueRotate === preset.filters.hueRotate;
                    return (
                      <button
                        key={preset.name}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setFilters({ ...preset.filters });
                        }}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setFilters({ ...preset.filters });
                        }}
                        className={`flex flex-col items-center gap-1 p-2 rounded-lg border transition-all select-none ${
                          active
                            ? "bg-blue-50 border-[#3B82F6] text-[#3B82F6]"
                            : "bg-gray-50 border-gray-100 text-gray-500 hover:border-gray-300"
                        }`}
                      >
                        <preset.icon className="w-4 h-4 pointer-events-none" />
                        <span className="text-[10px] font-medium pointer-events-none">{preset.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Sliders */}
                <div className="space-y-3">
                  {SLIDERS.map((s) => (
                    <div key={s.key} className="flex items-center gap-3">
                      <s.icon className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="text-xs text-gray-500 w-20 shrink-0">{s.label}</span>
                      <input
                        type="range"
                        min={s.min}
                        max={s.max}
                        step={s.step}
                        value={filters[s.key]}
                        onChange={(e) => updateFilter(s.key, Number(e.target.value))}
                        className="flex-1 h-1.5 bg-gray-200 rounded-full appearance-none cursor-pointer accent-[#3B82F6]"
                      />
                      <span className="text-xs text-gray-400 w-10 text-right tabular-nums">{filters[s.key]}</span>
                    </div>
                  ))}
                </div>

                <button
                  onClick={() => setFilters({ ...DEFAULT_FILTERS })}
                  className="w-full h-8 text-xs text-gray-500 hover:text-[#1A1A1A] bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3 h-3" /> Reset all filters
                </button>
              </div>
            )}

            {/* ---- SHAPE ---- */}
            {activeTab === "shape" && (
              <div className="space-y-4 animate-fade-in">
                <div className="grid grid-cols-4 gap-2">
                  {([
                    { id: "original" as ShapeType, label: t("editorOriginal"), icon: Square },
                    { id: "circle" as ShapeType, label: t("editorCircle"), icon: Circle },
                    { id: "rounded" as ShapeType, label: t("editorRounded"), icon: Crop },
                    { id: "oval" as ShapeType, label: t("editorOval"), icon: Maximize2 },
                  ]).map((s) => (
                    <button
                      key={s.id}
                      onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setShape(s.id); }}
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShape(s.id); }}
                      className={`flex flex-col items-center gap-1 p-3 rounded-lg border transition-all select-none ${
                        shape === s.id
                          ? "border-[#3B82F6] bg-blue-50 text-[#3B82F6]"
                          : "border-gray-200 bg-gray-50 text-gray-500 hover:border-gray-300"
                      }`}
                    >
                      <s.icon className="w-5 h-5 pointer-events-none" />
                      <span className="text-[10px] font-medium pointer-events-none">{s.label}</span>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-400">Shape is applied when you click Apply</p>
              </div>
            )}

            {/* ---- AI EDIT ---- */}
            {activeTab === "ai" && (
              <div className="space-y-3 animate-fade-in">
                {/* Tool selector */}
                <div className="flex gap-1 p-1 bg-gray-100 rounded-lg">
                  <button
                    onClick={() => { setAiMode("remove-bg"); setWandActive(false); setError(""); }}
                    className={`flex-1 py-2 rounded-md text-xs font-semibold transition-all ${
                      aiMode === "remove-bg" ? "bg-white text-[#1A1A1A] shadow-sm" : "text-gray-500"
                    }`}
                  >
                    Remove Tee Base
                  </button>
                  <button
                    onClick={() => { setAiMode("magic-wand"); setWandActive(false); setError(""); }}
                    className={`flex-1 py-2 rounded-md text-xs font-semibold transition-all ${
                      aiMode === "magic-wand" ? "bg-white text-[#1A1A1A] shadow-sm" : "text-gray-500"
                    }`}
                  >
                    Magic Wand
                  </button>
                  <button
                    onClick={() => { setAiMode("sharpen"); setWandActive(false); setError(""); }}
                    className={`flex-1 py-2 rounded-md text-xs font-semibold transition-all ${
                      aiMode === "sharpen" ? "bg-white text-[#1A1A1A] shadow-sm" : "text-gray-500"
                    }`}
                  >
                    Sharpen
                  </button>
                </div>

                {/* Remove Tee Base info */}
                {aiMode === "remove-bg" && (
                  <p className="text-xs text-gray-500">
                    Removes the tee's base colour by detecting the edge background and flood-filling connected pixels transparent. This blends your design softly into the fabric rather than printing a hard block — great for vintage or premium-feel prints.
                  </p>
                )}

                {/* Magic Wand controls */}
                {aiMode === "magic-wand" && (
                  <div className="space-y-3">
                    <p className="text-xs text-gray-500">
                      Click any colour on the preview above to remove connected pixels of that colour. Use the slider to adjust how similar colours must be to match.
                    </p>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-gray-500 w-16 shrink-0">Tolerance</span>
                      <input
                        type="range"
                        min={5}
                        max={80}
                        step={1}
                        value={magicTolerance}
                        onChange={(e) => setMagicTolerance(Number(e.target.value))}
                        className="flex-1 h-1.5 bg-gray-200 rounded-full appearance-none cursor-pointer accent-[#3B82F6]"
                      />
                      <span className="text-xs text-gray-400 w-8 text-right tabular-nums">{magicTolerance}</span>
                    </div>
                    <button
                      onClick={() => setWandActive(true)}
                      disabled={wandActive}
                      className={`w-full h-10 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-all ${
                        wandActive
                          ? "bg-blue-100 text-[#3B82F6] cursor-default"
                          : "bg-gradient-to-r from-violet-600 to-blue-600 text-white hover:from-violet-700 hover:to-blue-700 shadow-lg shadow-blue-500/25"
                      }`}
                    >
                      {wandActive ? (
                        <><MousePointerClick className="w-4 h-4" /> Click on image above...</>
                      ) : (
                        <><MousePointerClick className="w-4 h-4" /> Activate Magic Wand</>
                      )}
                    </button>
                  </div>
                )}

                {/* Sharpen controls */}
                {aiMode === "sharpen" && (
                  <div className="space-y-3">
                    <p className="text-xs text-gray-500">
                      Unsharp mask sharpening improves edge crispness for better DTF print quality. Higher values increase sharpness but may introduce noise.
                    </p>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-gray-500 w-16 shrink-0">Amount</span>
                      <input
                        type="range"
                        min={0.5}
                        max={3.0}
                        step={0.1}
                        value={sharpenAmount}
                        onChange={(e) => setSharpenAmount(Number(e.target.value))}
                        className="flex-1 h-1.5 bg-gray-200 rounded-full appearance-none cursor-pointer accent-[#3B82F6]"
                      />
                      <span className="text-xs text-gray-400 w-8 text-right tabular-nums">{sharpenAmount.toFixed(1)}x</span>
                    </div>
                    <button
                      onClick={handleSharpen}
                      disabled={aiLoading}
                      className={`w-full h-10 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-all ${
                        aiLoading
                          ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                          : "bg-gradient-to-r from-violet-600 to-blue-600 text-white hover:from-violet-700 hover:to-blue-700 shadow-lg shadow-blue-500/25"
                      }`}
                    >
                      {aiLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</> : <><Zap className="w-4 h-4" /> Apply Sharpen</>}
                    </button>
                  </div>
                )}

                {/* Remove BG action button */}
                {aiMode === "remove-bg" && (
                  <button
                    onClick={handleAiEdit}
                    disabled={aiLoading}
                    className={`w-full h-10 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-all ${
                      aiLoading
                        ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                        : "bg-gradient-to-r from-violet-600 to-blue-600 text-white hover:from-violet-700 hover:to-blue-700 shadow-lg shadow-blue-500/25"
                    }`}
                  >
                    {aiLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</> : <><Sparkles className="w-4 h-4" /> Remove Tee Base Colour</>}
                  </button>
                )}

                {error && (
                  <p className="text-xs text-red-500 bg-red-50 rounded-lg p-2">{error}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
