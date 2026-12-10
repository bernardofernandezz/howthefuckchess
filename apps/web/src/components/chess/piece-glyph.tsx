import type { Color, PieceType } from "@/lib/chess";
import { cn } from "@howthefuckchess/ui/lib/utils";

interface PieceGlyphProps {
  type: PieceType;
  color: Color;
  className?: string;
  ghost?: boolean;
}

export function PieceGlyph({ type, color, className, ghost = false }: PieceGlyphProps) {
  const fill = color === "w" ? "#f3edda" : "#191c12";
  const stroke = color === "w" ? "#25281b" : "#d9dfc9";
  const detail = color === "w" ? "#3f4332" : "#b9c3a7";
  const common = {
    fill,
    stroke,
    strokeWidth: 1.6,
    strokeLinejoin: "round" as const,
    strokeLinecap: "round" as const,
  };
  const detailStroke = {
    fill: "none",
    stroke: detail,
    strokeWidth: 1.1,
    strokeLinecap: "round" as const,
    opacity: 0.7,
  };

  return (
    <svg
      viewBox="0 0 48 48"
      role="img"
      aria-hidden="true"
      className={cn("piece", ghost && "opacity-35", className)}
    >
      {type === "p" && (
        <g {...common}>
          <circle cx="24" cy="13.5" r="6.2" />
          <path d="M21.1 19.5c.1 3.2-.7 5.5-2.9 8.4h11.6c-2.2-2.9-3-5.2-2.9-8.4Z" />
          <path d="M16.2 31.2h15.6l2.7 4.9H13.5Z" />
          <path d="M11.8 40.2h24.4l-1.5-4.1H13.3Z" />
          <path d="M18.2 27.9h11.6" {...detailStroke} />
        </g>
      )}

      {type === "n" && (
        <g {...common}>
          <path d="M30.9 11.2 32 5.4l4.4 7.4c3.1 2.1 4.9 5.4 4.9 9.4 0 4.3-2.2 7.6-5.3 10.6l-1.2 7.7H18l.7-8.1c.2-2.9 1.5-5.4 3.8-7.2-2.8-2.4-4.2-5.2-4.2-8.2 0-5.4 4.4-9.8 9.8-9.8h2.8Z" />
          <path d="M30.9 11.2c1.8 1.4 3 3.4 3.6 5.6" {...detailStroke} />
          <path d="M22.2 29.2c3.3 1.2 5.9 3.8 7.1 7.2" {...detailStroke} />
          <path d="M18 34.2h13" {...detailStroke} />
          <circle cx="38.2" cy="20.6" r="1.25" fill={detail} stroke="none" />
          <path d="M42.1 27.1c1-1.1 1.5-2.5 1.5-4.1" {...detailStroke} />
          <path d="M11.4 40.2h25.4L35.2 36H13.3Z" />
        </g>
      )}

      {type === "b" && (
        <g {...common}>
          <circle cx="24" cy="8.2" r="2.6" />
          <path d="M23.2 11.4c-4.1 4.4-7 8.4-6.6 12.4.4 3.6 3.3 5.6 7.4 5.6s6.9-2 7.3-5.6c.4-4-2.5-8-6.6-12.4Z" />
          <path d="M24 14.9v10.7M21.2 20.2h5.6" {...detailStroke} />
          <path d="M17.4 29.3h13.2l2 5.5H15.4Z" />
          <path d="M11.8 40.2h24.4l-1.5-4.1H13.3Z" />
          <path d="M19.2 32.1h9.6" {...detailStroke} />
        </g>
      )}

      {type === "r" && (
        <g {...common}>
          <path d="M14.2 10.5h5.1v4.2h3.5v-4.2h2.4v4.2h3.5v-4.2h5.1v9.7H14.2Z" />
          <path d="M16.6 20.2h14.8l-2 12.3H18.6Z" />
          <path d="M15.7 32.5h16.6l2.2 3.9H13.5Z" />
          <path d="M11.8 40.2h24.4l-1.5-4.1H13.3Z" />
          <path d="M18.7 24.3h10.6M19.9 28.4h9.2" {...detailStroke} />
        </g>
      )}

      {type === "q" && (
        <g {...common}>
          <circle cx="13.2" cy="12.1" r="2.4" />
          <circle cx="24" cy="8.1" r="2.4" />
          <circle cx="34.8" cy="12.1" r="2.4" />
          <path d="m13.2 14.2 3.5 6.2L24 10.7l7.3 9.7 3.5-6.2 2.1 12.4H11.1Z" />
          <path d="M17.9 26.2h12.2l1.5 7.6H16.4Z" />
          <path d="M14.9 33.8h18.2l2.1 3.7H12.8Z" />
          <path d="M11.8 40.2h24.4l-1.5-4.1H13.3Z" />
          <path d="M21 28.9h6M20.2 31.5h7.6" {...detailStroke} />
        </g>
      )}

      {type === "k" && (
        <g {...common}>
          <path d="M21.7 4.6h4.6v3.2h3.2V12h-3.2v3.1h-4.6V12h-3.2V7.8h3.2Z" />
          <path d="M16.2 19.2c.1-2.1 2.2-3.3 4-2.4l1.7-1.9 2.1 1.9 2.1-1.9 1.7 1.9c1.8-.9 3.9.3 4 2.4l-1.7 8.8H17.9Z" />
          <path d="M18.9 26.6h10.2l1.4 7.2H17.5Z" />
          <path d="M14.9 33.8h18.2l2.1 3.7H12.8Z" />
          <path d="M11.8 40.2h24.4l-1.5-4.1H13.3Z" />
          <path d="M20.5 22.3h7M21.7 29.3h4.6" {...detailStroke} />
        </g>
      )}
    </svg>
  );
}
