import { useRef, useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Check, RefreshCw, Trash2, Save, Loader2, Sparkles, PenLine, Type } from "lucide-react";

interface Point {
  x: number;
  y: number;
}

function perpendicularDistance(point: Point, lineStart: Point, lineEnd: Point): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.sqrt((point.x - lineStart.x) ** 2 + (point.y - lineStart.y) ** 2);
  let t = ((point.x - lineStart.x) * dx + (point.y - lineStart.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = lineStart.x + t * dx;
  const projY = lineStart.y + t * dy;
  return Math.sqrt((point.x - projX) ** 2 + (point.y - projY) ** 2);
}

function rdpSimplify(points: Point[], epsilon: number): Point[] {
  if (points.length < 3) return [...points];
  let maxDist = 0;
  let maxIdx = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = perpendicularDistance(points[i], points[0], points[points.length - 1]);
    if (d > maxDist) { maxDist = d; maxIdx = i; }
  }
  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, maxIdx + 1), epsilon);
    const right = rdpSimplify(points.slice(maxIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[points.length - 1]];
}

function gaussianSmooth(points: Point[], passes: number = 3): Point[] {
  if (points.length < 3) return points;
  let result = [...points];
  for (let p = 0; p < passes; p++) {
    const smoothed: Point[] = [result[0]];
    for (let i = 1; i < result.length - 1; i++) {
      smoothed.push({
        x: result[i - 1].x * 0.2 + result[i].x * 0.6 + result[i + 1].x * 0.2,
        y: result[i - 1].y * 0.2 + result[i].y * 0.6 + result[i + 1].y * 0.2,
      });
    }
    smoothed.push(result[result.length - 1]);
    result = smoothed;
  }
  return result;
}

function catmullRomToBezier(points: Point[], tension: number = 0.3): Point[] {
  if (points.length < 2) return points;
  const result: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const numSegments = 8;
    for (let t = 0; t <= numSegments; t++) {
      const s = t / numSegments;
      const s2 = s * s;
      const s3 = s2 * s;
      const x = tension * (
        (-s3 + 2 * s2 - s) * p0.x +
        (3 * s3 - 5 * s2 + 2) * p1.x +
        (-3 * s3 + 4 * s2 + s) * p2.x +
        (s3 - s2) * p3.x
      ) / 2;
      const y = tension * (
        (-s3 + 2 * s2 - s) * p0.y +
        (3 * s3 - 5 * s2 + 2) * p1.y +
        (-3 * s3 + 4 * s2 + s) * p2.y +
        (s3 - s2) * p3.y
      ) / 2;
      result.push({ x, y });
    }
  }
  return result;
}

function renderSmoothedSignature(
  strokes: Point[][],
  width: number,
  height: number
): string | null {
  if (strokes.length === 0) return null;

  const canvas = document.createElement("canvas");
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.scale(2, 2);
  ctx.clearRect(0, 0, width, height);

  for (const rawStroke of strokes) {
    if (rawStroke.length < 2) continue;

    const simplified = rdpSimplify(rawStroke, 3.5);
    const smoothed = gaussianSmooth(simplified, 5);
    const interpolated = catmullRomToBezier(smoothed, 1.0);

    if (interpolated.length < 2) continue;

    ctx.beginPath();
    ctx.moveTo(interpolated[0].x, interpolated[0].y);

    for (let i = 1; i < interpolated.length - 1; i++) {
      const cpx = (interpolated[i].x + interpolated[i + 1].x) / 2;
      const cpy = (interpolated[i].y + interpolated[i + 1].y) / 2;
      ctx.quadraticCurveTo(interpolated[i].x, interpolated[i].y, cpx, cpy);
    }
    ctx.lineTo(interpolated[interpolated.length - 1].x, interpolated[interpolated.length - 1].y);

    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  return canvas.toDataURL("image/png");
}

type NameTransform = "full" | "title_initials_last" | "initial_last" | "first_last_initial" | "initials" | "last_only" | "dr_abbreviated" | "last_comma_first";

function transformName(input: string, transform: NameTransform): string {
  if (transform === "full") return input;
  const titles = ["dr.", "dra.", "prof.", "profa.", "esp.", "me.", "doutor", "doutora"];
  const words = input.trim().split(/\s+/);
  let title = "";
  let nameWords: string[] = [];
  if (words.length > 0 && titles.includes(words[0].toLowerCase())) {
    title = words[0];
    nameWords = words.slice(1);
  } else {
    nameWords = words;
  }
  if (nameWords.length === 0) return input;
  const firstName = nameWords[0];
  const lastName = nameWords.length > 1 ? nameWords[nameWords.length - 1] : "";
  const middleNames = nameWords.length > 2 ? nameWords.slice(1, -1) : [];
  switch (transform) {
    case "title_initials_last":
      if (!lastName) return input;
      return [(title || "Dr."), `${firstName[0]}.`, lastName].join(" ");
    case "initial_last":
      if (!lastName) return input;
      return [title, `${firstName[0]}.`, lastName].filter(Boolean).join(" ");
    case "first_last_initial":
      if (!lastName) return input;
      return [title, firstName, `${lastName[0]}.`].filter(Boolean).join(" ");
    case "initials":
      return (title ? title + " " : "") + nameWords.map(w => `${w[0].toUpperCase()}.`).join("");
    case "last_only":
      return lastName || firstName;
    case "dr_abbreviated":
      if (!lastName) return input;
      return [(title || "Dr."), `${firstName[0]}.`, ...middleNames.map(m => `${m[0]}.`), lastName].join(" ");
    case "last_comma_first":
      if (!lastName) return input;
      return `${lastName}, ${firstName[0]}.`;
    default:
      return input;
  }
}

const FONT_DEFS = [
  { family: "Great Vibes",    url: "https://fonts.googleapis.com/css2?family=Great+Vibes&display=swap",             weight: "400", italic: false },
  { family: "Dancing Script", url: "https://fonts.googleapis.com/css2?family=Dancing+Script:wght@700&display=swap", weight: "700", italic: false },
  { family: "Pinyon Script",  url: "https://fonts.googleapis.com/css2?family=Pinyon+Script&display=swap",           weight: "400", italic: false },
  { family: "Satisfy",        url: "https://fonts.googleapis.com/css2?family=Satisfy&display=swap",                 weight: "400", italic: false },
  { family: "Alex Brush",     url: "https://fonts.googleapis.com/css2?family=Alex+Brush&display=swap",              weight: "400", italic: false },
  { family: "Parisienne",     url: "https://fonts.googleapis.com/css2?family=Parisienne&display=swap",              weight: "400", italic: false },
  { family: "Birthstone",     url: "https://fonts.googleapis.com/css2?family=Birthstone&display=swap",              weight: "400", italic: false },
  { family: "Italianno",      url: "https://fonts.googleapis.com/css2?family=Italianno&display=swap",               weight: "400", italic: false },
  { family: "Ephesis",        url: "https://fonts.googleapis.com/css2?family=Ephesis&display=swap",                 weight: "400", italic: false },
  { family: "Dr Sugiyama",    url: "https://fonts.googleapis.com/css2?family=Dr+Sugiyama&display=swap",             weight: "400", italic: false },
  { family: "Yellowtail",     url: "https://fonts.googleapis.com/css2?family=Yellowtail&display=swap",              weight: "400", italic: false },
  { family: "Rochester",      url: "https://fonts.googleapis.com/css2?family=Rochester&display=swap",               weight: "400", italic: false },
  { family: "Kalam",          url: "https://fonts.googleapis.com/css2?family=Kalam:wght@700&display=swap",          weight: "700", italic: true  },
  { family: "Caveat",         url: "https://fonts.googleapis.com/css2?family=Caveat:wght@700&display=swap",         weight: "700", italic: true  },
  { family: "Lovers Quarrel", url: "https://fonts.googleapis.com/css2?family=Lovers+Quarrel&display=swap",          weight: "400", italic: false },
];

function fd(family: string) { return FONT_DEFS.find(f => f.family === family)!; }

const SIGNATURE_FONTS: Array<{ id: string; name: string; family: string; url: string; weight: string; italic: boolean; size: number; transform: NameTransform }> = [
  { id: "gv-full",  name: "Fluída",                ...fd("Great Vibes"),    size: 56, transform: "full" },
  { id: "gv-med",   name: "Fluída · Médica",        ...fd("Great Vibes"),    size: 60, transform: "title_initials_last" },
  { id: "ds-full",  name: "Elegante",               ...fd("Dancing Script"), size: 50, transform: "full" },
  { id: "ds-abbr",  name: "Elegante · Abreviada",   ...fd("Dancing Script"), size: 54, transform: "initial_last" },
  { id: "ps-full",  name: "Clássica",               ...fd("Pinyon Script"),  size: 54, transform: "full" },
  { id: "ps-init",  name: "Clássica · Iniciais",    ...fd("Pinyon Script"),  size: 58, transform: "initials" },
  { id: "sa-full",  name: "Assinada",               ...fd("Satisfy"),        size: 46, transform: "full" },
  { id: "sa-last",  name: "Assinada · Sobrenome",   ...fd("Satisfy"),        size: 52, transform: "last_only" },
  { id: "ab-full",  name: "Delicada",               ...fd("Alex Brush"),     size: 52, transform: "full" },
  { id: "ab-abbr",  name: "Delicada · Abrev.",      ...fd("Alex Brush"),     size: 58, transform: "first_last_initial" },
  { id: "pa-full",  name: "Francesa",               ...fd("Parisienne"),     size: 50, transform: "full" },
  { id: "pa-med",   name: "Francesa · Médica",      ...fd("Parisienne"),     size: 54, transform: "dr_abbreviated" },
  { id: "bi-full",  name: "Cursiva",                ...fd("Birthstone"),     size: 56, transform: "full" },
  { id: "bi-med",   name: "Cursiva · Médica",       ...fd("Birthstone"),     size: 60, transform: "title_initials_last" },
  { id: "it-full",  name: "Italiana",               ...fd("Italianno"),      size: 60, transform: "full" },
  { id: "it-last",  name: "Italiana · Sobrenome",   ...fd("Italianno"),      size: 66, transform: "last_only" },
  { id: "ep-full",  name: "Livre",                  ...fd("Ephesis"),        size: 54, transform: "full" },
  { id: "ep-abbr",  name: "Livre · Abreviada",      ...fd("Ephesis"),        size: 60, transform: "initial_last" },
  { id: "dr-full",  name: "Médica",                 ...fd("Dr Sugiyama"),    size: 56, transform: "full" },
  { id: "dr-abbr",  name: "Médica · Abreviada",     ...fd("Dr Sugiyama"),    size: 60, transform: "dr_abbreviated" },
  { id: "yt-full",  name: "Retrô",                  ...fd("Yellowtail"),     size: 44, transform: "full" },
  { id: "yt-inv",   name: "Retrô · Invertida",      ...fd("Yellowtail"),     size: 48, transform: "last_comma_first" },
  { id: "ro-full",  name: "Formal",                 ...fd("Rochester"),      size: 48, transform: "full" },
  { id: "ro-med",   name: "Formal · Médica",        ...fd("Rochester"),      size: 52, transform: "title_initials_last" },
  { id: "ka-full",  name: "Rápida",                 ...fd("Kalam"),          size: 44, transform: "full" },
  { id: "ka-init",  name: "Rápida · Iniciais",      ...fd("Kalam"),          size: 52, transform: "initials" },
  { id: "ca-full",  name: "Espontânea",             ...fd("Caveat"),         size: 46, transform: "full" },
  { id: "lq-full",  name: "Sofisticada",            ...fd("Lovers Quarrel"), size: 54, transform: "full" },
];

async function loadGoogleFont(url: string, family: string, weight: string): Promise<void> {
  const id = `gfont-${family.replace(/\s/g, "-")}`;
  if (!document.getElementById(id)) {
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = url;
    document.head.appendChild(link);
  }
  await document.fonts.load(`${weight} 40px '${family}'`).catch(() => {});
  await new Promise((r) => setTimeout(r, 300));
}

async function generateTextSignature(
  text: string,
  fontFamily: string,
  fontSize: number,
  weight: string = "400",
  italic: boolean = false,
  transform: NameTransform = "full"
): Promise<string> {
  const displayText = transformName(text, transform);
  const scale = 2;
  const W = 500;
  const H = 140;
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.clearRect(0, 0, W, H);
  const style = italic ? "italic " : "";
  ctx.font = `${style}${weight} ${fontSize}px '${fontFamily}', cursive`;
  ctx.fillStyle = "#111827";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText(displayText, W / 2, H / 2);
  return canvas.toDataURL("image/png");
}

interface SignaturePadModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teamMemberId: string;
}

export function SignaturePadModal({ open, onOpenChange, teamMemberId }: SignaturePadModalProps) {
  const { toast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const lastPosRef = useRef({ x: 0, y: 0 });
  const [mode, setMode] = useState<"view" | "draw" | "type">("draw");
  const [inputTab, setInputTab] = useState<"draw" | "type">("draw");
  const strokesRef = useRef<Point[][]>([]);
  const currentStrokeRef = useRef<Point[]>([]);
  const [smoothedPreview, setSmoothedPreview] = useState<string | null>(null);
  const [hasDrawn, setHasDrawn] = useState(false);

  const [typedName, setTypedName] = useState("");
  const [fontPreviews, setFontPreviews] = useState<Record<string, string>>({});
  const [selectedFontId, setSelectedFontId] = useState<string | null>(null);
  const [fontsLoading, setFontsLoading] = useState(false);

  const { data: signatureData, isLoading } = useQuery<{ signatureData: string } | null>({
    queryKey: ["/api/signatures/me", `?teamMemberId=${teamMemberId}`],
    enabled: open && !!teamMemberId,
  });

  useEffect(() => {
    if (signatureData?.signatureData) {
      setMode("view");
    } else {
      setMode("draw");
      setInputTab("draw");
    }
  }, [signatureData]);

  useEffect(() => {
    if (!open) {
      setSmoothedPreview(null);
      setHasDrawn(false);
      strokesRef.current = [];
      currentStrokeRef.current = [];
      setTypedName("");
      setFontPreviews({});
      setSelectedFontId(null);
    }
  }, [open]);

  useEffect(() => {
    if (inputTab === "type") {
      setFontsLoading(true);
      Promise.all(FONT_DEFS.map((f) => loadGoogleFont(f.url, f.family, f.weight))).finally(() => {
        setFontsLoading(false);
      });
    }
  }, [inputTab]);

  useEffect(() => {
    if (inputTab !== "type" || !typedName.trim()) {
      setFontPreviews({});
      setSelectedFontId(null);
      return;
    }
    const generate = async () => {
      const previews: Record<string, string> = {};
      for (const font of SIGNATURE_FONTS) {
        previews[font.id] = await generateTextSignature(typedName, font.family, font.size, font.weight, font.italic, font.transform);
      }
      setFontPreviews(previews);
      setSelectedFontId(null);
    };
    const timeout = setTimeout(generate, 300);
    return () => clearTimeout(timeout);
  }, [typedName, inputTab]);

  const saveMutation = useMutation({
    mutationFn: async (base64: string) => {
      await apiRequest("POST", "/api/signatures", {
        teamMemberId,
        signatureData: base64,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/signatures/me"] });
      toast({ title: "Assinatura salva com sucesso!" });
      setMode("view");
      setSmoothedPreview(null);
      setHasDrawn(false);
      strokesRef.current = [];
      setTypedName("");
      setFontPreviews({});
      setSelectedFontId(null);
    },
    onError: () => {
      toast({ title: "Erro ao salvar assinatura", variant: "destructive" });
    },
  });

  const getPos = useCallback((e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ("touches" in e) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }, []);

  const startDrawing = useCallback((e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    isDrawingRef.current = true;
    const pos = getPos(e);
    lastPosRef.current = pos;
    currentStrokeRef.current = [pos];
  }, [getPos]);

  const draw = useCallback((e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!isDrawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    lastPosRef.current = pos;
    currentStrokeRef.current.push(pos);
  }, [getPos]);

  const stopDrawing = useCallback(() => {
    if (isDrawingRef.current && currentStrokeRef.current.length > 1) {
      strokesRef.current.push([...currentStrokeRef.current]);
      currentStrokeRef.current = [];
      setHasDrawn(true);

      const canvas = canvasRef.current;
      if (canvas) {
        const preview = renderSmoothedSignature(strokesRef.current, canvas.width, canvas.height);
        setSmoothedPreview(preview);
      }
    }
    isDrawingRef.current = false;
  }, []);

  const clearCanvas = useCallback(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx && canvasRef.current) {
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    strokesRef.current = [];
    currentStrokeRef.current = [];
    setSmoothedPreview(null);
    setHasDrawn(false);
  }, []);

  const handleSave = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const base64 = canvas.toDataURL("image/png");
    saveMutation.mutate(base64);
  }, [saveMutation]);

  const handleSaveSmoothed = useCallback(() => {
    if (!smoothedPreview) return;
    saveMutation.mutate(smoothedPreview);
  }, [saveMutation, smoothedPreview]);

  const handleSaveTyped = useCallback(async () => {
    if (!selectedFontId) return;
    const font = SIGNATURE_FONTS.find((f) => f.id === selectedFontId);
    if (!font || !typedName.trim()) return;
    const dataUrl = await generateTextSignature(typedName, font.family, font.size, font.weight, font.italic, font.transform);
    saveMutation.mutate(dataUrl);
  }, [selectedFontId, typedName, saveMutation]);

  const resetToEdit = () => {
    setMode("draw");
    setInputTab("draw");
    setSmoothedPreview(null);
    setHasDrawn(false);
    strokesRef.current = [];
    setTypedName("");
    setFontPreviews({});
    setSelectedFontId(null);
    setTimeout(clearCanvas, 50);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-2xl flex flex-col p-0 gap-0 overflow-hidden"
        style={{ maxHeight: "90vh" }}
        hideCloseButton={false}
      >
        {/* ── CABEÇALHO FIXO ── */}
        <div className="shrink-0 px-6 pt-6 pb-4 border-b bg-white">
          <DialogHeader className="mb-0">
            <DialogTitle data-testid="text-signature-title">Assinatura Eletrônica</DialogTitle>
          </DialogHeader>

          {/* Abas — visíveis apenas nos modos de edição */}
          {!isLoading && (mode === "draw" || mode === "type") && (
            <div className="flex rounded-full border border-slate-200 p-1 bg-slate-50 mt-4">
              <button
                onClick={() => { setInputTab("draw"); setMode("draw"); }}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-1.5 rounded-full text-sm font-medium transition-all",
                  inputTab === "draw"
                    ? "bg-white text-[#4a9f91] shadow-sm border border-slate-200"
                    : "text-slate-500 hover:text-slate-700"
                )}
                data-testid="tab-draw-signature"
              >
                <PenLine className="h-3.5 w-3.5" />
                Desenhar
              </button>
              <button
                onClick={() => { setInputTab("type"); setMode("type"); }}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-1.5 rounded-full text-sm font-medium transition-all",
                  inputTab === "type"
                    ? "bg-white text-[#4a9f91] shadow-sm border border-slate-200"
                    : "text-slate-500 hover:text-slate-700"
                )}
                data-testid="tab-type-signature"
              >
                <Type className="h-3.5 w-3.5" />
                Digitar nome
              </button>
            </div>
          )}

          {/* Campo de nome — fixo no cabeçalho quando em modo "type" */}
          {!isLoading && inputTab === "type" && (mode === "draw" || mode === "type") && (
            <div className="mt-3 space-y-1">
              <label className="text-sm text-slate-600 font-medium">Digite seu nome completo</label>
              <Input
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                placeholder="Ex: Dr. João Silva"
                className="rounded-full"
                data-testid="input-typed-name"
              />
            </div>
          )}
        </div>

        {/* ── ÁREA ROLÁVEL ── */}
        <div className="flex-1 overflow-y-auto px-6 py-4 min-h-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              {/* VIEW mode */}
              {mode === "view" && signatureData?.signatureData && (
                <div className="space-y-3 py-2">
                  <div className="flex items-center justify-center rounded-lg border bg-white p-4">
                    <img
                      src={signatureData.signatureData}
                      alt="Assinatura"
                      className="max-h-[120px] object-contain"
                      data-testid="img-signature-preview"
                    />
                  </div>
                  <div className="flex items-center justify-center gap-2 text-sm text-green-600" data-testid="status-signature-saved">
                    <Check className="h-4 w-4" />
                    Assinatura cadastrada
                  </div>
                </div>
              )}

              {/* DRAW mode content */}
              {(mode === "draw" || mode === "type") && inputTab === "draw" && (
                <div className="space-y-3">
                  <div className="rounded-lg border-2 border-dashed border-muted-foreground/30 overflow-hidden">
                    <canvas
                      ref={canvasRef}
                      width={400}
                      height={200}
                      className="w-full cursor-crosshair bg-white"
                      style={{ touchAction: "none" }}
                      onMouseDown={startDrawing}
                      onMouseMove={draw}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      onTouchStart={startDrawing}
                      onTouchMove={draw}
                      onTouchEnd={stopDrawing}
                      data-testid="canvas-signature"
                    />
                  </div>
                  <p className="text-center text-xs text-muted-foreground">
                    Desenhe sua assinatura acima
                  </p>
                  {hasDrawn && smoothedPreview && (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#4a9f91]">
                        <Sparkles className="h-3.5 w-3.5" />
                        Sugestão suavizada
                      </div>
                      <div
                        className="rounded-lg border border-[#4a9f91]/30 bg-[#4a9f91]/5 p-3 cursor-pointer hover:border-[#4a9f91]/60 transition-colors"
                        onClick={handleSaveSmoothed}
                        data-testid="btn-use-smoothed-signature"
                      >
                        <img
                          src={smoothedPreview}
                          alt="Sugestão suavizada"
                          className="w-full max-h-[100px] object-contain"
                          data-testid="img-smoothed-preview"
                        />
                      </div>
                      <button
                        onClick={handleSaveSmoothed}
                        disabled={saveMutation.isPending}
                        className="w-full flex items-center justify-center gap-2 text-xs text-[#4a9f91] hover:text-[#3d8a7d] font-medium py-1 transition-colors"
                        data-testid="btn-accept-smoothed"
                      >
                        {saveMutation.isPending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        Usar assinatura suavizada
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TYPE mode content — font grid */}
              {(mode === "draw" || mode === "type") && inputTab === "type" && (
                <div className="space-y-3">
                  {fontsLoading && (
                    <div className="flex items-center justify-center py-8 gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Carregando estilos...
                    </div>
                  )}
                  {!fontsLoading && !typedName.trim() && (
                    <p className="text-center text-xs text-muted-foreground py-8">
                      Digite seu nome acima para ver as opções de estilo
                    </p>
                  )}
                  {!fontsLoading && typedName.trim() && Object.keys(fontPreviews).length > 0 && (
                    <>
                      <p className="text-xs text-slate-500">
                        Escolha um estilo de assinatura{" "}
                        <span className="text-slate-400">({SIGNATURE_FONTS.length} opções)</span>:
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {SIGNATURE_FONTS.map((font) => (
                          <button
                            key={font.id}
                            onClick={() => setSelectedFontId(font.id)}
                            className={cn(
                              "rounded-xl border-2 p-2 transition-all text-left",
                              selectedFontId === font.id
                                ? "border-[#4a9f91] bg-[#4a9f91]/5 shadow-sm"
                                : "border-slate-200 hover:border-[#4a9f91]/40 bg-white"
                            )}
                            data-testid={`btn-font-${font.id}`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider">
                                {font.name}
                              </span>
                              {selectedFontId === font.id && (
                                <Check className="h-3 w-3 text-[#4a9f91]" />
                              )}
                            </div>
                            {fontPreviews[font.id] ? (
                              <img
                                src={fontPreviews[font.id]}
                                alt={`Assinatura estilo ${font.name}`}
                                className="w-full max-h-[52px] object-contain"
                              />
                            ) : (
                              <div className="h-10 flex items-center justify-center">
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* ── RODAPÉ FIXO ── */}
        {!isLoading && (
          <div className="shrink-0 px-6 py-4 border-t bg-white">
            {/* VIEW mode footer */}
            {mode === "view" && signatureData?.signatureData && (
              <div className="flex justify-center">
                <Button
                  variant="outline"
                  className="rounded-full"
                  onClick={resetToEdit}
                  data-testid="button-redo-signature"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Refazer Assinatura
                </Button>
              </div>
            )}

            {/* DRAW mode footer */}
            {(mode === "draw" || mode === "type") && inputTab === "draw" && (
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="rounded-full flex-1"
                  onClick={clearCanvas}
                  data-testid="button-clear-signature"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Limpar
                </Button>
                <Button
                  className="rounded-full flex-1 bg-[#4a9f91] hover:bg-[#3d8a7d]"
                  onClick={handleSave}
                  disabled={saveMutation.isPending || !hasDrawn}
                  data-testid="button-save-signature"
                >
                  {saveMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4 mr-2" />
                  )}
                  Salvar Original
                </Button>
              </div>
            )}

            {/* TYPE mode footer */}
            {(mode === "draw" || mode === "type") && inputTab === "type" && (
              <Button
                className="w-full rounded-full bg-[#4a9f91] hover:bg-[#3d8a7d]"
                onClick={handleSaveTyped}
                disabled={!selectedFontId || saveMutation.isPending || !typedName.trim()}
                data-testid="button-save-typed-signature"
              >
                {saveMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                {selectedFontId ? "Salvar Assinatura Selecionada" : "Selecione um estilo acima"}
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
