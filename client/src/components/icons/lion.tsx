import type { CSSProperties, HTMLAttributes } from "react";
import lionUrl from "@assets/image_1778763860322.png";

/**
 * Ícone do leão da Receita Federal (mascote do IRPF).
 *
 * Usa CSS `mask-image` em vez de `<img>` pra que a cor venha do `currentColor`
 * do contexto — assim o ícone responde a hover/ativo/selecionado exatamente
 * como os ícones do lucide-react.
 *
 * Aceita `className` (ex.: "h-4 w-4") pra manter compatibilidade com os
 * demais itens do menu.
 */
export function Lion({
  className,
  style,
  ...props
}: HTMLAttributes<HTMLSpanElement>) {
  const maskStyle: CSSProperties = {
    backgroundColor: "currentColor",
    WebkitMaskImage: `url(${lionUrl})`,
    maskImage: `url(${lionUrl})`,
    WebkitMaskRepeat: "no-repeat",
    maskRepeat: "no-repeat",
    WebkitMaskPosition: "center",
    maskPosition: "center",
    WebkitMaskSize: "contain",
    maskSize: "contain",
    display: "inline-block",
    ...style,
  };
  return (
    <span
      aria-hidden="true"
      className={className}
      style={maskStyle}
      {...props}
    />
  );
}

export default Lion;
