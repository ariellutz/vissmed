import type { SVGProps } from "react";

/**
 * Ícone de leão (mascote do Imposto de Renda no Brasil).
 * Estilo stroke-based 24x24 compatível com lucide-react: aceita `className`,
 * herda `currentColor` e responde a `strokeWidth` se necessário.
 */
export function Lion({
  strokeWidth = 2,
  ...props
}: SVGProps<SVGSVGElement> & { strokeWidth?: number | string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {/* Juba: pétalas ao redor do rosto */}
      <path d="M12 3c-.6 1.1-1.7 1.6-3 1.5C8.4 5.7 7.2 6 6 5.6c.1 1.3-.5 2.3-1.6 3 1 .7 1.5 1.7 1.4 3-1.2.6-1.7 1.7-1.5 3 1.3.1 2.2.8 2.6 2" />
      <path d="M12 3c.6 1.1 1.7 1.6 3 1.5.6 1.2 1.8 1.5 3 1.1-.1 1.3.5 2.3 1.6 3-1 .7-1.5 1.7-1.4 3 1.2.6 1.7 1.7 1.5 3-1.3.1-2.2.8-2.6 2" />
      {/* Rosto */}
      <circle cx="12" cy="13" r="5" />
      {/* Olhos */}
      <circle cx="10" cy="12" r="0.6" fill="currentColor" stroke="none" />
      <circle cx="14" cy="12" r="0.6" fill="currentColor" stroke="none" />
      {/* Focinho */}
      <path d="M11 15h2" />
      <path d="M12 15v1.5" />
    </svg>
  );
}

export default Lion;
