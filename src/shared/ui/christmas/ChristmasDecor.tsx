import type { ReactNode } from "react";
import "./christmas.css";

/** Colores de la temporada reutilizados por los componentes del slice. */
export const XMAS = {
  pageBg: "#f5f1ea",
  headerBg: "#173a44",
  green: "#1f4a3f",
  gold: "#f2c14e",
  cream: "#fdf6e3",
} as const;

const BULB_COLORS = ["#e0473f", "#f2c14e", "#3fae6a", "#fdf6e3", "#4fb3d9"];
const BULB_COUNT = 24;

/** Cable ondulado con focos de colores, para colgar bajo la barra superior. */
export function ChristmasGarland({
  className = "absolute left-0 top-0 h-[60px] w-full",
}: {
  /** Posición y tamaño; por defecto va absoluta al tope de su contenedor. */
  className?: string;
}) {
  const wire = Array.from({ length: BULB_COUNT }, (_, i) => `Q${30 + i * 60},40 ${60 + i * 60},18`).join(" ");
  return (
    <svg
      viewBox="0 0 1440 60"
      preserveAspectRatio="none"
      aria-hidden
      className={`pointer-events-none ${className}`}
    >
      <path d={`M0,18 ${wire}`} fill="none" stroke="#2b3a33" strokeWidth="2" />
      {Array.from({ length: BULB_COUNT }, (_, i) => (
        <g key={i} className="xmas-bulb" style={{ animationDelay: `${(i % 5) * 0.4}s` }}>
          <rect x={27 + i * 60} y="27" width="6" height="5" rx="1" fill="#2b3a33" />
          <ellipse cx={30 + i * 60} cy="38" rx="6" ry="9" fill={BULB_COLORS[i % BULB_COLORS.length]} />
        </g>
      ))}
    </svg>
  );
}

/** Onda inferior del encabezado que funde con el fondo de la página. */
export function ChristmasWave() {
  return (
    <svg
      viewBox="0 0 1440 40"
      preserveAspectRatio="none"
      aria-hidden
      className="pointer-events-none absolute -bottom-px left-0 h-8 w-full"
    >
      <path
        d="M0 40V22c80-14 150 6 240-4s160-16 260-2 170 10 260-4 180-12 280 0 150 10 240-2 110-6 160 0V40z"
        fill={XMAS.pageBg}
      />
    </svg>
  );
}

/** Estrellita dorada del eyebrow. */
export function ChristmasStar() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill={XMAS.gold} aria-hidden>
      <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z" />
    </svg>
  );
}

/** Acebo decorativo para los títulos de sección. */
export function HollyIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden className="shrink-0">
      <path d="M12 13c-3-6-8-6-10-4 3 0 4 2 4 4 2-1 4 0 6 0z" fill="#2f7a4f" />
      <path d="M12 13c3-6 8-6 10-4-3 0-4 2-4 4-2-1-4 0-6 0z" fill="#3f9a63" />
      <circle cx="10.5" cy="14.5" r="2" fill="#c0392b" />
      <circle cx="13.5" cy="14.5" r="2" fill="#d9483b" />
    </svg>
  );
}

/** Contorno de nieve: lomitas irregulares arriba y dos gotas colgando abajo. */
const SNOW_PATH =
  "M0 10C0 4 6 2 14 3C40 0 70 4 100 2C140 0 180 4 220 2C250 1 280 1 292 3C298 4 300 7 300 10" +
  "C300 12 296 12 290 12C270 12 262 13 258 15C255 17 251 17 250 14C248 12 236 12 200 12" +
  "C160 12 120 13 96 12C88 12 86 13 85 17C84 20 80 20 79 16C78 13 74 12 60 12C40 12 20 12 10 12C4 12 0 12 0 10Z";

/**
 * "Nieve" acumulada sobre el borde superior de una tarjeta (el padre debe ser
 * `relative`). `inset`: se asoma un poco por encima del borde (tarjetas sobre
 * fondo oscuro); sin `inset` queda pegada al borde interior (paneles).
 */
export function SnowCap({ inset = true, className = "h-[14px]" }: { inset?: boolean; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 300 20"
      preserveAspectRatio="none"
      className={`pointer-events-none absolute ${className} drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.12)] ${
        inset ? "-top-[6px] left-1.5 right-1.5 w-[calc(100%-12px)]" : "left-0 right-0 top-0 w-full"
      }`}
    >
      <path d={SNOW_PATH} fill="#ffffff" />
    </svg>
  );
}

function ChristmasTree() {
  return (
    <svg width="40" height="44" viewBox="0 0 40 44" aria-hidden className="shrink-0">
      <path d="M20 2l3 6h-6z" fill="#f2c14e" />
      <path d="M20 7L8 22h6L5 33h10l-6 9h22l-6-9h10l-9-11h6z" fill="#3f9a63" />
      <rect x="17" y="40" width="6" height="4" fill="#7a4e2e" />
      <circle cx="15" cy="20" r="1.8" fill="#e0473f" />
      <circle cx="24" cy="28" r="1.8" fill="#f2c14e" />
      <circle cx="14" cy="34" r="1.8" fill="#4fb3d9" />
      <circle cx="27" cy="36" r="1.8" fill="#e0473f" />
    </svg>
  );
}

/** Banner de felicitación bajo el encabezado. */
export function ChristmasBanner({ title, message }: { title: string; message: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-[#1f4a3f] px-[22px] py-4 text-[#fdf6e3]">
      <ChristmasTree />
      <div className="min-w-0 flex-[1_1_300px]">
        <div className="font-serif text-[22px]">{title}</div>
        <div className="mt-0.5 text-[13px] text-[#cfe3d6]">{message}</div>
      </div>
    </div>
  );
}
