import { useRef, useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Check, RefreshCw, Trash2, Save, Loader2, Sparkles } from "lucide-react";

interface Point {
  x: number;
  y: number;
}

function smoothPoints(points: Point[], iterations: number = 3): Point[] {
  if (points.length < 3) return points;
  let result = [...points];
  for (let iter = 0; iter < iterations; iter++) {
    const smoothed: Point[] = [result[0]];
    for (let i = 0; i < result.length - 1; i++) {
      const p0 = result[i];
      const p1 = result[i + 1];
      smoothed.push({ x: p0.x * 0.75 + p1.x * 0.25, y: p0.y * 0.75 + p1.y * 0.25 });
      smoothed.push({ x: p0.x * 0.25 + p1.x * 0.75, y: p0.y * 0.25 + p1.y * 0.75 });
    }
    smoothed.push(result[result.length - 1]);
    result = smoothed;
  }
  return result;
}

function reducePoints(points: Point[], tolerance: number = 2): Point[] {
  if (points.length < 3) return points;
  const result: Point[] = [points[0]];
  let lastKept = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const dx = points[i].x - lastKept.x;
    const dy = points[i].y - lastKept.y;
    if (Math.sqrt(dx * dx + dy * dy) >= tolerance) {
      result.push(points[i]);
      lastKept = points[i];
    }
  }
  result.push(points[points.length - 1]);
  return result;
}

function renderSmoothedSignature(
  strokes: Point[][],
  width: number,
  height: number
): string | null {
  if (strokes.length === 0) return null;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = "#1a1a2e";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const stroke of strokes) {
    if (stroke.length < 2) continue;
    const reduced = reducePoints(stroke, 1.5);
    const smooth = smoothPoints(reduced, 3);
    if (smooth.length < 2) continue;

    ctx.beginPath();
    ctx.moveTo(smooth[0].x, smooth[0].y);

    if (smooth.length === 2) {
      ctx.lineTo(smooth[1].x, smooth[1].y);
    } else {
      for (let i = 1; i < smooth.length - 1; i++) {
        const cpx = (smooth[i].x + smooth[i + 1].x) / 2;
        const cpy = (smooth[i].y + smooth[i + 1].y) / 2;
        ctx.quadraticCurveTo(smooth[i].x, smooth[i].y, cpx, cpy);
      }
      const last = smooth[smooth.length - 1];
      ctx.lineTo(last.x, last.y);
    }
    ctx.stroke();
  }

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
  const [mode, setMode] = useState<"view" | "draw">("draw");
  const strokesRef = useRef<Point[][]>([]);
  const currentStrokeRef = useRef<Point[]>([]);
  const [smoothedPreview, setSmoothedPreview] = useState<string | null>(null);
  const [hasDrawn, setHasDrawn] = useState(false);

  const { data: signatureData, isLoading } = useQuery<{ signatureData: string } | null>({
    queryKey: ["/api/signatures/me", `?teamMemberId=${teamMemberId}`],
    enabled: open && !!teamMemberId,
  });

  useEffect(() => {
    if (signatureData?.signatureData) {
      setMode("view");
    } else {
      setMode("draw");
    }
  }, [signatureData]);

  useEffect(() => {
    if (!open) {
      setSmoothedPreview(null);
      setHasDrawn(false);
      strokesRef.current = [];
      currentStrokeRef.current = [];
    }
  }, [open]);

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" hideCloseButton={false}>
        <DialogHeader>
          <DialogTitle data-testid="text-signature-title">Assinatura Eletrônica</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-4">
            {mode === "view" && signatureData?.signatureData && (
              <div className="space-y-3">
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
                <div className="flex justify-center">
                  <Button
                    variant="outline"
                    className="rounded-full"
                    onClick={() => {
                      setMode("draw");
                      setSmoothedPreview(null);
                      setHasDrawn(false);
                      strokesRef.current = [];
                      setTimeout(clearCanvas, 50);
                    }}
                    data-testid="button-redo-signature"
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Refazer Assinatura
                  </Button>
                </div>
              </div>
            )}

            {mode === "draw" && (
              <div className="space-y-3">
                {signatureData?.signatureData && (
                  <div className="flex items-center justify-center text-xs text-muted-foreground">
                    <span className="border-t flex-1" />
                    <span className="px-3">ou</span>
                    <span className="border-t flex-1" />
                  </div>
                )}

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

                <div className="flex gap-3 sm:flex-row">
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
                    disabled={saveMutation.isPending}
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
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
