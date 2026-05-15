import { useRef, useState, useCallback, useEffect } from "react";
import {
  Upload, X, Sparkles, Loader2, Wand2, Minus, Plus,
  ArrowUp, ArrowDown, ArrowLeft, ArrowRight, AlignCenter,
} from "lucide-react";
import { useShirt } from "@/context/ShirtContext";
import { useI18n } from "@/i18n/I18nContext";
import ImageEditor from "./ImageEditor";

const SHIRT_FRONT: Record<string, string> = {
  white: "/shirt-white.png?v=3",
  black: "/shirt-black.png?v=3",
  "sport-grey": "/shirt-sport-grey.png?v=3",
  charcoal: "/shirt-charcoal.png?v=3",
  navy: "/shirt-navy.png?v=3",
  azalea: "/shirt-azalea.png?v=3",
  heliconia: "/shirt-heliconia.png?v=3",
  "light-blue": "/shirt-light-blue.png?v=3",
  "carolina-blue": "/shirt-carolina-blue.png?v=3",
  "royal-blue": "/shirt-royal-blue.png?v=3",
  sapphire: "/shirt-sapphire.png?v=3",
  red: "/shirt-red.png?v=3",
  maroon: "/shirt-maroon.png?v=3",
  sand: "/shirt-sand.png?v=3",
  lime: "/shirt-lime.png?v=3",
  "irish-green": "/shirt-irish-green.png?v=3",
};
const SHIRT_BACK: Record<string, string> = {
  white: "/shirt-white-back.png?v=3",
  black: "/shirt-black-back.png?v=3",
  "sport-grey": "/shirt-sport-grey-back.png?v=3",
  charcoal: "/shirt-charcoal-back.png?v=3",
  navy: "/shirt-navy-back.png?v=3",
  azalea: "/shirt-azalea-back.png?v=3",
  heliconia: "/shirt-heliconia-back.png?v=3",
  "light-blue": "/shirt-light-blue-back.png?v=3",
  "carolina-blue": "/shirt-carolina-blue-back.png?v=3",
  "royal-blue": "/shirt-royal-blue-back.png?v=3",
  sapphire: "/shirt-sapphire-back.png?v=3",
  red: "/shirt-red-back.png?v=3",
  maroon: "/shirt-maroon-back.png?v=3",
  sand: "/shirt-sand-back.png?v=3",
  lime: "/shirt-lime-back.png?v=3",
  "irish-green": "/shirt-irish-green-back.png?v=3",
};

const COLOR_MAP: Record<string, string> = {
  white: "#FFFFFF",
  black: "#111111",
  "sport-grey": "#A5A5A5",
  charcoal: "#333333",
  navy: "#1E3A8A",
  azalea: "#E85A9A",
  heliconia: "#D92B85",
  "light-blue": "#A8D4E6",
  "carolina-blue": "#6AA3C6",
  "royal-blue": "#1E4D9E",
  sapphire: "#0F3B6E",
  red: "#DC2626",
  maroon: "#5C1825",
  sand: "#C8B99A",
  lime: "#C4D849",
  "irish-green": "#1A7A42",
};

// A3 = 297mm x 420mm portrait
const A3_WIDTH_MM = 297;
const A3_HEIGHT_MM = 420;

// Print area as % of the ACTUAL SHIRT BODY (not the full PNG)
const PRINT_AREA_FRONT = { xPct: 0.30, yPct: 0.24, wPct: 0.40, hPct: 0.55 };
const PRINT_AREA_BACK  = { xPct: 0.30, yPct: 0.24, wPct: 0.40, hPct: 0.55 };

type DesignMode = "upload" | "ai";
type ShirtView = "front" | "back";

function getShirtBodyBounds(img: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

  let minX = canvas.width, minY = canvas.height, maxX = 0, maxY = 0;
  let found = false;

  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const alpha = data[(y * canvas.width + x) * 4 + 3];
      if (alpha > 20) {
        found = true;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
  }

  if (!found) return null;
  return {
    x: minX / canvas.width,
    y: minY / canvas.height,
    w: (maxX - minX) / canvas.width,
    h: (maxY - minY) / canvas.height,
  };
}

export default function DesignStudio() {
  const {
    state,
    setColor,
    setDesignImage,
    setDesignPosPct,
    setDesignScale,
    setHasBackPrint,
    setBackDesignImage,
    setBackDesignPosPct,
    setBackDesignScale,
  } = useShirt();
  const { t, lang } = useI18n();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [shirtLoaded, setShirtLoaded] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const backFileInputRef = useRef<HTMLInputElement>(null);
  const designImageRef = useRef<HTMLImageElement | null>(null);
  const shirtImageRef = useRef<HTMLImageElement | null>(null);
  const bodyBoundsRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);

  const [view, setView] = useState<ShirtView>("front");
  const [backDesignMode, setBackDesignMode] = useState<DesignMode>("upload");
  const [backPrompt, setBackPrompt] = useState("");
  const [backGenerating, setBackGenerating] = useState(false);
  const [backAiError, setBackAiError] = useState("");

  // Image editor state for front and back
  const [editingFront, setEditingFront] = useState(false);
  const [editingBack, setEditingBack] = useState(false);
  const [frontUploadSrc, setFrontUploadSrc] = useState<string | null>(null);
  const [backUploadSrc, setBackUploadSrc] = useState<string | null>(null);

  const isFront = view === "front";
  const currentShirtImages = isFront ? SHIRT_FRONT : SHIRT_BACK;
  const printAreaPct = isFront ? PRINT_AREA_FRONT : PRINT_AREA_BACK;

  const currentDesignImage   = isFront ? state.designImage       : state.backDesignImage;
  const currentDesignPosPct  = isFront ? state.designPosPct      : state.backDesignPosPct;
  const currentDesignScale   = isFront ? state.designScale       : state.backDesignScale;
  const setCurrentDesignPosPct  = isFront ? setDesignPosPct       : setBackDesignPosPct;
  const setCurrentDesignScale   = isFront ? setDesignScale          : setBackDesignScale;

  const getShirtBodyOnCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !shirtImageRef.current || !bodyBoundsRef.current) return null;
    const rect = canvas.getBoundingClientRect();
    const shirt = shirtImageRef.current;
    const bounds = bodyBoundsRef.current;

    const pngScale = Math.min(rect.width / shirt.naturalWidth, rect.height / shirt.naturalHeight);
    const pngW = shirt.naturalWidth * pngScale;
    const pngH = shirt.naturalHeight * pngScale;
    const pngX = (rect.width - pngW) / 2;
    const pngY = (rect.height - pngH) / 2;

    const bodyX = pngX + pngW * bounds.x;
    const bodyY = pngY + pngH * bounds.y;
    const bodyW = pngW * bounds.w;
    const bodyH = pngH * bounds.h;

    return { x: bodyX, y: bodyY, w: bodyW, h: bodyH, pngX, pngY, pngW, pngH };
  }, [shirtLoaded]);

  const getPrintArea = useCallback(() => {
    const body = getShirtBodyOnCanvas();
    if (!body) return null;
    const pa = printAreaPct;
    const x = body.x + body.w * pa.xPct;
    const y = body.y + body.h * pa.yPct;
    const w = body.w * pa.wPct;
    const h = body.h * pa.hPct;
    return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
  }, [getShirtBodyOnCanvas, printAreaPct]);

  // Compute max position offset (as % of print area) accounting for design aspect ratio
  const getMaxOffsets = useCallback((scalePct: number) => {
    if (!designImageRef.current) return { x: 0, y: 0 };
    const a3Aspect = A3_WIDTH_MM / A3_HEIGHT_MM; // 0.707
    const designAspect = designImageRef.current.naturalWidth / designImageRef.current.naturalHeight;

    let fitWPct: number, fitHPct: number;
    if (designAspect > a3Aspect) {
      // Design is wider than A3 — width fills 100%, height is less
      fitWPct = 100;
      fitHPct = (a3Aspect / designAspect) * 100;
    } else {
      // Design is taller than A3 — height fills 100%, width is less
      fitWPct = (designAspect / a3Aspect) * 100;
      fitHPct = 100;
    }

    return {
      x: Math.max(0, (100 - scalePct * (fitWPct / 100)) / 2),
      y: Math.max(0, (100 - scalePct * (fitHPct / 100)) / 2),
    };
  }, []);

  const clampPositionPct = useCallback((pos: { x: number; y: number }, scalePct: number) => {
    const maxOff = getMaxOffsets(scalePct);
    return {
      x: Math.max(-maxOff.x, Math.min(maxOff.x, pos.x)),
      y: Math.max(-maxOff.y, Math.min(maxOff.y, pos.y)),
    };
  }, [getMaxOffsets]);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, rect.width, rect.height);

    if (!shirtImageRef.current || !bodyBoundsRef.current) return;

    const body = getShirtBodyOnCanvas();
    if (!body) return;

    ctx.drawImage(shirtImageRef.current, body.pngX, body.pngY, body.pngW, body.pngH);

    const pa = getPrintArea();
    if (!pa) return;

    ctx.strokeStyle = "rgba(59, 130, 246, 0.4)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(pa.x, pa.y, pa.w, pa.h);
    ctx.setLineDash([]);

    const a3Label = lang === "zh" ? "A3 最大印刷範圍" : "A3 MAX PRINT AREA";
    ctx.fillStyle = "rgba(59, 130, 246, 0.6)";
    ctx.font = "10px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(a3Label, pa.cx, pa.y - 10);
    ctx.font = "9px Inter, sans-serif";
    ctx.fillStyle = "rgba(59, 130, 246, 0.45)";
    ctx.fillText(`${A3_WIDTH_MM}mm x ${A3_HEIGHT_MM}mm`, pa.cx, pa.y - 1);

    if (designImageRef.current && currentDesignImage) {
      const design = designImageRef.current;
      const fitScale = Math.min(pa.w / design.naturalWidth, pa.h / design.naturalHeight);
      const actualScale = (currentDesignScale / 100) * fitScale;
      const dw = design.naturalWidth * actualScale;
      const dh = design.naturalHeight * actualScale;

      const centerX = pa.cx + (currentDesignPosPct.x / 100) * pa.w;
      const centerY = pa.cy + (currentDesignPosPct.y / 100) * pa.h;
      const drawX = centerX - dw / 2;
      const drawY = centerY - dh / 2;

      ctx.drawImage(design, drawX, drawY, dw, dh);

      ctx.strokeStyle = "#3B82F6";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(drawX, drawY, dw, dh);
      ctx.setLineDash([]);

      const hs = 7;
      ctx.fillStyle = "#3B82F6";
      [[drawX, drawY], [drawX + dw, drawY], [drawX, drawY + dh], [drawX + dw, drawY + dh]].forEach(([cx, cy]) => {
        ctx.fillRect(cx - hs / 2, cy - hs / 2, hs, hs);
      });

      ctx.strokeStyle = "rgba(59, 130, 246, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(centerX - 8, centerY); ctx.lineTo(centerX + 8, centerY);
      ctx.moveTo(centerX, centerY - 8); ctx.lineTo(centerX, centerY + 8);
      ctx.stroke();

      const aspect = design.naturalWidth / design.naturalHeight;
      const a3Aspect = A3_WIDTH_MM / A3_HEIGHT_MM;
      let printW: number, printH: number;
      if (aspect > a3Aspect) {
        printW = Math.round(A3_WIDTH_MM * (currentDesignScale / 100));
        printH = Math.round(printW / aspect);
      } else {
        printH = Math.round(A3_HEIGHT_MM * (currentDesignScale / 100));
        printW = Math.round(printH * aspect);
      }
      ctx.fillStyle = "rgba(59, 130, 246, 0.75)";
      ctx.font = "bold 9px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${printW}mm x ${printH}mm`, centerX, drawY + dh + 14);
    }
  }, [currentDesignImage, currentDesignPosPct, currentDesignScale, shirtLoaded, getShirtBodyOnCanvas, getPrintArea, lang]);

  useEffect(() => {
    setShirtLoaded(false);
    bodyBoundsRef.current = null;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      shirtImageRef.current = img;
      const bounds = getShirtBodyBounds(img);
      bodyBoundsRef.current = bounds;
      setShirtLoaded(true);
    };
    img.src = currentShirtImages[state.color];
  }, [state.color, view]);

  useEffect(() => {
    if (currentDesignImage) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => { designImageRef.current = img; drawCanvas(); };
      img.src = currentDesignImage;
    } else {
      designImageRef.current = null;
      drawCanvas();
    }
  }, [currentDesignImage, drawCanvas]);

  useEffect(() => {
    if (shirtLoaded) drawCanvas();
  }, [shirtLoaded, currentDesignPosPct, currentDesignScale, drawCanvas]);

  // File uploads — open editor instead of directly setting
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    const r = new FileReader();
    r.onload = (ev) => {
      setFrontUploadSrc(ev.target?.result as string);
      setEditingFront(true);
    };
    r.readAsDataURL(f);
  };
  const handleBackFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    const r = new FileReader();
    r.onload = (ev) => {
      setBackUploadSrc(ev.target?.result as string);
      setEditingBack(true);
    };
    r.readAsDataURL(f);
  };

  const generateBackAIImage = async () => {
    if (!backPrompt.trim()) return;
    setBackGenerating(true); setBackAiError("");
    try {
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(backPrompt.trim())}?width=512&height=512&nologo=true&seed=${Date.now()}`;
      const res = await fetch(url); const blob = await res.blob();
      const dataUrl = await new Promise<string>((r) => { const rd = new FileReader(); rd.onloadend = () => r(rd.result as string); rd.readAsDataURL(blob); });
      setBackDesignImage(dataUrl);
    } catch { setBackAiError(t("designAiGenerating")); } finally { setBackGenerating(false); }
  };

  // Size & position controls
  const setScale = (v: number) => {
    const clamped = Math.max(10, Math.min(100, v));
    setCurrentDesignScale(clamped);
    setCurrentDesignPosPct(clampPositionPct(currentDesignPosPct, clamped));
  };
  const nudgePos = (dx: number, dy: number) => {
    const raw = { x: currentDesignPosPct.x + dx, y: currentDesignPosPct.y + dy };
    setCurrentDesignPosPct(clampPositionPct(raw, currentDesignScale));
  };
  const centerPos = () => {
    setCurrentDesignPosPct({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (!currentDesignImage) return;
    e.preventDefault();
    setScale(currentDesignScale + (e.deltaY > 0 ? -2 : 2));
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!currentDesignImage) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  };
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging || !currentDesignImage) return;
    const pa = getPrintArea();
    if (!pa) return;
    const dxPct = ((e.clientX - dragStart.x) / pa.w) * 100;
    const dyPct = ((e.clientY - dragStart.y) / pa.h) * 100;
    setCurrentDesignPosPct(clampPositionPct({ x: currentDesignPosPct.x + dxPct, y: currentDesignPosPct.y + dyPct }, currentDesignScale));
    setDragStart({ x: e.clientX, y: e.clientY });
  };
  const handleMouseUp = () => setIsDragging(false);

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (!currentDesignImage) return;
    const t = e.touches[0];
    setIsDragging(true);
    setDragStart({ x: t.clientX, y: t.clientY });
  };
  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDragging || !currentDesignImage) return;
    const t = e.touches[0];
    const pa = getPrintArea();
    if (!pa) return;
    const dxPct = ((t.clientX - dragStart.x) / pa.w) * 100;
    const dyPct = ((t.clientY - dragStart.y) / pa.h) * 100;
    setCurrentDesignPosPct(clampPositionPct({ x: currentDesignPosPct.x + dxPct, y: currentDesignPosPct.y + dyPct }, currentDesignScale));
    setDragStart({ x: t.clientX, y: t.clientY });
  };
  const handleTouchEnd = () => setIsDragging(false);

  // ---- Position/size controls panel (shown under mockup when design loaded) ----
  const PositionControls = () => {
    if (!currentDesignImage) return null;
    return (
      <div className="mt-4 space-y-4 animate-fade-in">
        {/* Size Slider */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#1A1A1A]">{t("designPrintSize")}</span>
            <span className="text-xs text-gray-400">{t("designFullA3")}</span>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setScale(currentDesignScale - 3)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors shrink-0"><Minus className="w-4 h-4 text-gray-500" /></button>
            <div className="flex-1 relative">
              <input type="range" min={10} max={100} step={1} value={currentDesignScale} onChange={(e) => setScale(Number(e.target.value))} className="w-full h-2 bg-gray-200 rounded-full appearance-none cursor-pointer accent-[#3B82F6]" />
            </div>
            <button onClick={() => setScale(currentDesignScale + 3)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors shrink-0"><Plus className="w-4 h-4 text-gray-500" /></button>
            <span className="text-sm font-semibold text-[#1A1A1A] w-14 text-right tabular-nums">{currentDesignScale}%</span>
          </div>
        </div>

        {/* Position Controls */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#1A1A1A]">{t("designPosition")}</span>
            <span className="text-xs text-gray-400">{t("designDragHint")}</span>
          </div>

          {/* Directional pad */}
          <div className="flex flex-col items-center gap-1">
            <button onClick={() => nudgePos(0, -5)} className="w-10 h-10 flex items-center justify-center rounded-lg bg-gray-50 hover:bg-gray-100 active:bg-gray-200 transition-colors border border-gray-200">
              <ArrowUp className="w-4 h-4 text-gray-600" />
            </button>
            <div className="flex items-center gap-1">
              <button onClick={() => nudgePos(-5, 0)} className="w-10 h-10 flex items-center justify-center rounded-lg bg-gray-50 hover:bg-gray-100 active:bg-gray-200 transition-colors border border-gray-200">
                <ArrowLeft className="w-4 h-4 text-gray-600" />
              </button>
              <button onClick={centerPos} className="w-10 h-10 flex items-center justify-center rounded-lg bg-[#3B82F6] hover:bg-blue-600 active:bg-blue-700 transition-colors" title={t("designCenter")}>
                <AlignCenter className="w-4 h-4 text-white" />
              </button>
              <button onClick={() => nudgePos(5, 0)} className="w-10 h-10 flex items-center justify-center rounded-lg bg-gray-50 hover:bg-gray-100 active:bg-gray-200 transition-colors border border-gray-200">
                <ArrowRight className="w-4 h-4 text-gray-600" />
              </button>
            </div>
            <button onClick={() => nudgePos(0, 5)} className="w-10 h-10 flex items-center justify-center rounded-lg bg-gray-50 hover:bg-gray-100 active:bg-gray-200 transition-colors border border-gray-200">
              <ArrowDown className="w-4 h-4 text-gray-600" />
            </button>
          </div>

          <p className="text-xs text-gray-400 text-left">
            {currentDesignPosPct.x === 0 && currentDesignPosPct.y === 0
              ? t("designCentered")
              : `${t("designOffset")} ${currentDesignPosPct.x > 0 ? t("designRight") : currentDesignPosPct.x < 0 ? t("designLeft") : ""} ${Math.abs(currentDesignPosPct.x).toFixed(0)}%${currentDesignPosPct.y !== 0 ? ", " : ""}${currentDesignPosPct.y < 0 ? t("designUp") : currentDesignPosPct.y > 0 ? t("designDown") : ""} ${Math.abs(currentDesignPosPct.y).toFixed(0)}%`}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6">
      <div className="grid grid-cols-1 gap-8 items-start">
        {/* Heading */}
        <div>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1A1A1A] mb-3">{t("designTitle")}</h2>
        </div>

        {/* Mockup + position controls directly underneath */}
        <div>
          <div className="relative bg-gray-200 rounded-2xl shadow-xl border border-gray-100 overflow-hidden" style={{ aspectRatio: "3/4" }}>
            <canvas ref={canvasRef} className={`w-full h-full ${currentDesignImage ? (isDragging ? "cursor-grabbing" : "cursor-grab") : "cursor-default"}`} onWheel={handleWheel} onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp} onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd} />
            {!shirtLoaded && <div className="absolute inset-0 flex items-center justify-center"><div className="w-8 h-8 border-2 border-gray-300 border-t-[#3B82F6] rounded-full animate-spin" /></div>}
          </div>

          {/* Size & position controls right under the mockup */}
          <PositionControls />
        </div>

        {/* Front/Back toggle */}
        <div className="flex gap-1 p-1 bg-gray-100 rounded-xl">
          <button onClick={() => setView("front")} className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all ${view === "front" ? "bg-white text-[#1A1A1A] shadow-sm" : "text-gray-500 hover:text-[#1A1A1A]"}`}>{t("designFront")}</button>
          <button onClick={() => setView("back")} className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all ${view === "back" ? "bg-white text-[#1A1A1A] shadow-sm" : "text-gray-500 hover:text-[#1A1A1A]"}`}>{t("designBack")}</button>
        </div>

        {/* Disclaimer text */}
        <div>
          <p className="text-left text-xs text-gray-400">Dotted box = A3 max print area (297mm x 420mm). Design is confined within this area.</p>
          <p className="text-left text-xs text-gray-400 mt-1">{t("designDisclaimerSize")}</p>
        </div>

        {/* Controls */}
        <div className="space-y-8">
          {isFront && (
            <div className="space-y-4 animate-fade-in">
              {editingFront && frontUploadSrc ? (
                <ImageEditor
                  imageSrc={frontUploadSrc}
                  onSave={(edited) => { setDesignImage(edited); setEditingFront(false); setFrontUploadSrc(null); }}
                  onCancel={() => { setEditingFront(false); setFrontUploadSrc(null); }}
                />
              ) : (
                <FrontDesignControls
                  state={state}
                  onUpload={handleFileUpload}
                  onRemove={() => setDesignImage(null)}
                  onEdit={() => { if (state.designImage) { setFrontUploadSrc(state.designImage); setEditingFront(true); } }}
                  fileInputRef={fileInputRef}
                />
              )}
            </div>
          )}
          {!isFront && (
            <div className="space-y-4 animate-fade-in">
              <div className="flex items-center justify-between p-4 bg-white rounded-xl border border-gray-200">
                <div><p className="font-semibold text-[#1A1A1A]">{t("designAddBack")}</p><p className="text-sm text-gray-500">{t("designBackExtra")}</p></div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-[#3B82F6]">+${state.backPrintPrice}</span>
                  <button onClick={() => setHasBackPrint(!state.hasBackPrint)} className={`w-12 h-7 rounded-full transition-all relative ${state.hasBackPrint ? "bg-[#3B82F6]" : "bg-gray-300"}`}><div className={`w-5 h-5 bg-white rounded-full shadow absolute top-1 transition-all ${state.hasBackPrint ? "left-6" : "left-1"}`} /></button>
                </div>
              </div>
              {state.hasBackPrint && (
                <div className="animate-fade-in space-y-4">
                  {editingBack && backUploadSrc ? (
                    <ImageEditor
                      imageSrc={backUploadSrc}
                      onSave={(edited) => { setBackDesignImage(edited); setEditingBack(false); setBackUploadSrc(null); }}
                      onCancel={() => { setEditingBack(false); setBackUploadSrc(null); }}
                    />
                  ) : (
                    <BackDesignControls
                      state={state}
                      backDesignMode={backDesignMode}
                      setBackDesignMode={setBackDesignMode}
                      onUpload={handleBackFileUpload}
                      onRemove={() => setBackDesignImage(null)}
                      onEdit={() => { if (state.backDesignImage) { setBackUploadSrc(state.backDesignImage); setEditingBack(true); } }}
                      backFileInputRef={backFileInputRef}
                      backPrompt={backPrompt}
                      setBackPrompt={setBackPrompt}
                      backGenerating={backGenerating}
                      backAiError={backAiError}
                      onGenerate={generateBackAIImage}
                    />
                  )}
                </div>
              )}
            </div>
          )}

          <div className="space-y-3">
            <label className="block text-sm font-semibold text-[#1A1A1A] uppercase tracking-wide">{t("designShirtColour")}</label>
            <div className="flex flex-wrap gap-3">
              {Object.entries(COLOR_MAP).map(([name, hex]) => (<button key={name} onClick={() => setColor(name)} className={`w-12 h-12 rounded-full border-2 transition-all ${state.color === name ? "border-[#3B82F6] scale-110 shadow-lg" : "border-gray-200 hover:border-gray-400"}`} style={{ backgroundColor: hex }} title={name.charAt(0).toUpperCase() + name.slice(1)} />))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---- Sub-components ----

function FrontDesignControls({ state, onUpload, onRemove, onEdit, fileInputRef }: { state: import("@/context/ShirtContext").ShirtState; onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void; onRemove: () => void; onEdit: () => void; fileInputRef: React.RefObject<HTMLInputElement | null> }) {
  const { t } = useI18n();
  const [mode, setMode] = useState<DesignMode>("upload");
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState("");
  const { setDesignImage } = useShirt();

  const generateAIImage = async () => {
    if (!prompt.trim()) return;
    setGenerating(true); setAiError("");
    try {
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.trim())}?width=512&height=512&nologo=true&seed=${Date.now()}`;
      const res = await fetch(url); const blob = await res.blob();
      const dataUrl = await new Promise<string>((r) => { const rd = new FileReader(); rd.onloadend = () => r(rd.result as string); rd.readAsDataURL(blob); });
      setDesignImage(dataUrl);
    } catch { setAiError(t("designAiGenerating")); } finally { setGenerating(false); }
  };

  if (state.designImage) return (
    <div className="flex items-center gap-3 p-4 bg-white rounded-xl border border-gray-200 animate-fade-in">
      <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center overflow-hidden shrink-0"><img src={state.designImage} alt={t("designFront")} className="w-full h-full object-cover" /></div>
      <div className="flex-1 min-w-0"><p className="text-sm font-medium text-[#1A1A1A] truncate">{t("designFront")}</p></div>
      <button onClick={onEdit} className="p-2 hover:bg-blue-50 rounded-lg transition-colors" title={t("editorTitle")}><Sparkles className="w-4 h-4 text-[#3B82F6]" /></button>
      <button onClick={onRemove} className="p-2 hover:bg-gray-100 rounded-lg transition-colors"><X className="w-4 h-4 text-gray-500" /></button>
    </div>
  );

  return (
    <div className="space-y-3">
      <label className="block text-sm font-semibold text-[#1A1A1A] uppercase tracking-wide">{t("designFront")}</label>
      <div className="flex gap-1 p-1 bg-gray-100 rounded-xl">
        <button onClick={() => setMode("upload")} className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${mode === "upload" ? "bg-white text-[#1A1A1A] shadow-sm" : "text-gray-500"}`}><Upload className="w-4 h-4" />{t("designUploadBtn")}</button>
        <button onClick={() => setMode("ai")} className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${mode === "ai" ? "bg-white text-[#1A1A1A] shadow-sm" : "text-gray-500"}`}><Sparkles className="w-4 h-4" />{t("designAiGenerate")}</button>
      </div>
      {mode === "upload" && <><input ref={fileInputRef} type="file" accept="image/png,image/jpeg" onChange={onUpload} className="hidden" /><button onClick={() => fileInputRef.current?.click()} className="w-full h-32 border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center gap-2 hover:border-[#3B82F6] hover:bg-blue-50/50 transition-all group"><Upload className="w-6 h-6 text-gray-400 group-hover:text-[#3B82F6]" /><span className="text-sm text-gray-500 group-hover:text-[#3B82F6] font-medium">{t("designUpload")}</span></button></>}
      {mode === "ai" && <div className="space-y-3 animate-fade-in"><textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); generateAIImage(); }}} placeholder={t("designAiPlaceholder")} className="w-full h-24 px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-none" />{aiError && <p className="text-xs text-red-500">{aiError}</p>}<button onClick={generateAIImage} disabled={!prompt.trim() || generating} className={`w-full h-11 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all ${prompt.trim() && !generating ? "bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-lg shadow-blue-500/25" : "bg-gray-200 text-gray-400 cursor-not-allowed"}`}>{generating ? <><Loader2 className="w-4 h-4 animate-spin" />{t("designAiGenerating")}</> : <><Wand2 className="w-4 h-4" />{t("designAiBtn")}</>}</button></div>}
    </div>
  );
}

function BackDesignControls({ state, backDesignMode, setBackDesignMode, onUpload, onRemove, onEdit, backFileInputRef, backPrompt, setBackPrompt, backGenerating, backAiError, onGenerate }: { state: import("@/context/ShirtContext").ShirtState; backDesignMode: DesignMode; setBackDesignMode: (m: DesignMode) => void; onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void; onRemove: () => void; onEdit: () => void; backFileInputRef: React.RefObject<HTMLInputElement | null>; backPrompt: string; setBackPrompt: (s: string) => void; backGenerating: boolean; backAiError: string; onGenerate: () => void }) {
  const { t } = useI18n();
  if (state.backDesignImage) return (
    <div className="flex items-center gap-3 p-4 bg-white rounded-xl border border-gray-200 animate-fade-in">
      <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center overflow-hidden shrink-0"><img src={state.backDesignImage} alt="Back" className="w-full h-full object-cover" /></div>
      <div className="flex-1 min-w-0"><p className="text-sm font-medium text-[#1A1A1A] truncate">{t("designBack")}</p><p className="text-xs text-gray-500">Drag to position, scroll to resize</p></div>
      <button onClick={onEdit} className="p-2 hover:bg-blue-50 rounded-lg transition-colors" title={t("editorTitle")}><Sparkles className="w-4 h-4 text-[#3B82F6]" /></button>
      <button onClick={onRemove} className="p-2 hover:bg-gray-100 rounded-lg transition-colors"><X className="w-4 h-4 text-gray-500" /></button>
    </div>
  );

  return (
    <div className="space-y-3 animate-fade-in">
      <label className="block text-sm font-semibold text-[#1A1A1A] uppercase tracking-wide">{t("designBack")}</label>
      <div className="flex gap-1 p-1 bg-gray-100 rounded-xl">
        <button onClick={() => setBackDesignMode("upload")} className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${backDesignMode === "upload" ? "bg-white text-[#1A1A1A] shadow-sm" : "text-gray-500"}`}><Upload className="w-4 h-4" />{t("designUploadBtn")}</button>
        <button onClick={() => setBackDesignMode("ai")} className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${backDesignMode === "ai" ? "bg-white text-[#1A1A1A] shadow-sm" : "text-gray-500"}`}><Sparkles className="w-4 h-4" />{t("designAiGenerate")}</button>
      </div>
      {backDesignMode === "upload" && <><input ref={backFileInputRef} type="file" accept="image/png,image/jpeg" onChange={onUpload} className="hidden" /><button onClick={() => backFileInputRef.current?.click()} className="w-full h-32 border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center gap-2 hover:border-[#3B82F6] hover:bg-blue-50/50 transition-all group"><Upload className="w-6 h-6 text-gray-400 group-hover:text-[#3B82F6]" /><span className="text-sm text-gray-500 group-hover:text-[#3B82F6] font-medium">{t("designUpload")}</span></button></>}
      {backDesignMode === "ai" && <div className="space-y-3 animate-fade-in"><textarea value={backPrompt} onChange={(e) => setBackPrompt(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onGenerate(); }}} placeholder={t("designAiPlaceholder")} className="w-full h-24 px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-none" />{backAiError && <p className="text-xs text-red-500">{backAiError}</p>}<button onClick={onGenerate} disabled={!backPrompt.trim() || backGenerating} className={`w-full h-11 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all ${backPrompt.trim() && !backGenerating ? "bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-lg shadow-blue-500/25" : "bg-gray-200 text-gray-400 cursor-not-allowed"}`}>{backGenerating ? <><Loader2 className="w-4 h-4 animate-spin" />{t("designAiGenerating")}</> : <><Wand2 className="w-4 h-4" />{t("designAiBtn")}</>}</button></div>}
    </div>
  );
}
