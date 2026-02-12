import { useRef, useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Check, RefreshCw, Trash2, Save, Loader2 } from "lucide-react";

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
    lastPosRef.current = getPos(e);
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
  }, [getPos]);

  const stopDrawing = useCallback(() => {
    isDrawingRef.current = false;
  }, []);

  const clearCanvas = useCallback(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx && canvasRef.current) {
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  }, []);

  const handleSave = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const base64 = canvas.toDataURL("image/png");
    saveMutation.mutate(base64);
  }, [saveMutation]);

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
                    Salvar Assinatura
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
