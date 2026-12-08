import { useMemo, type CSSProperties } from "react";
import "./season-layer.css";

interface SeasonLayerProps {
  /** Cantidad de copos (por defecto 18). */
  count?: number;
  className?: string;
  /** Variante navideña de portada: copos de 3–6px, opacidad .75 y caída con vaivén. */
  festive?: boolean;
  /** Distancia de caída (px o unidad CSS, p. ej. "105vh"); el alto del contenedor. */
  fall?: number | string;
}

/**
 * Copos de nieve suaves, sólo CSS. Decorativo: no recibe clics, se oculta a
 * lector de pantalla y la animación se apaga con `prefers-reduced-motion`.
 * Debe ir dentro de un contenedor `relative overflow-hidden`.
 */
export default function SeasonLayer({ count = 18, className = "", festive = false, fall }: SeasonLayerProps) {
  // Posiciones pseudoaleatorias deterministas (sin saltos entre renders).
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: `${(i * 37 + 11) % 100}%`,
        size: festive ? 3 + ((i * 5) % 4) : 3 + ((i * 5) % 5),
        duration: 9 + ((i * 7) % 8),
        delay: -((i * 13) % 14),
        drift: ((i % 2 === 0 ? 1 : -1) * (8 + ((i * 3) % 16))),
        opacity: festive ? 0.75 : 0.35 + ((i * 11) % 40) / 100,
      })),
    [count, festive],
  );

  return (
    <div aria-hidden className={`season-layer ${festive ? "season-layer--festive" : ""} pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      style={fall ? ({ "--fall": typeof fall === "number" ? `${fall}px` : fall } as CSSProperties) : undefined}
    >
      {flakes.map((f, i) => (
        <span
          key={i}
          className="season-flake"
          style={{
            left: f.left,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ["--drift" as string]: `${f.drift}px`,
          }}
        />
      ))}
    </div>
  );
}
