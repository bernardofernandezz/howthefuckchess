import {
  Chess,
  fileOf,
  isLightSquare,
  PROMOTION_PIECES,
  parseSquare,
  rankOf,
  squareName,
  type Color,
  type Move,
} from "@/lib/chess";
import { cn } from "@howthefuckchess/ui/lib/utils";
import { useEffect, useMemo, useState } from "react";

import { PieceGlyph } from "./piece-glyph";

export interface BoardArrow {
  from: string;
  to: string;
  tone?: "signal" | "coral" | "amber";
}

interface ChessBoardProps {
  fen: string;
  orientation?: Color;
  interactive?: boolean;
  onMove?: (move: Move) => void;
  lastMove?: { from: number; to: number } | null;
  arrows?: BoardArrow[];
  hintMove?: BoardArrow | null;
  highlightSquares?: string[];
  checkSquare?: string | null;
  showCoords?: boolean;
  className?: string;
  mini?: boolean;
  dimmed?: boolean;
  onSquareClick?: (square: number) => void;
}

const TONE_COLORS: Record<NonNullable<BoardArrow["tone"]>, string> = {
  signal: "#dcff5a",
  coral: "#ff7050",
  amber: "#efc765",
};

function displayCoords(square: number, orientation: Color) {
  const row = rankOf(square);
  const file = fileOf(square);
  return orientation === "w"
    ? { row, col: file }
    : { row: 7 - row, col: 7 - file };
}

export function ChessBoard({
  fen,
  orientation = "w",
  interactive = true,
  onMove,
  lastMove,
  arrows = [],
  hintMove,
  highlightSquares = [],
  checkSquare,
  showCoords = true,
  className,
  mini = false,
  dimmed = false,
  onSquareClick,
}: ChessBoardProps) {
  const chess = useMemo(() => new Chess(fen), [fen]);
  const [selected, setSelected] = useState<number | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: number;
    to: number;
    color: Color;
  } | null>(null);

  useEffect(() => {
    setSelected(null);
    setPendingPromotion(null);
  }, [fen]);

  const legal = useMemo(() => (selected === null ? [] : chess.movesFrom(selected)), [chess, selected]);
  const destinations = useMemo(() => new Map(legal.map((move) => [move.to, move])), [legal]);
  const king = chess.kingSquare(chess.turn);
  const inCheck = chess.isCheck() ? squareName(king) : null;
  const activeCheck = checkSquare ?? inCheck;

  const allArrows = [
    ...arrows,
    ...(hintMove ? [{ ...hintMove, tone: hintMove.tone ?? "signal" }] : []),
  ];

  const submitMove = (move: Move) => {
    setSelected(null);
    onMove?.(move);
  };

  const handleSquare = (square: number) => {
    onSquareClick?.(square);
    if (!interactive) return;
    const piece = chess.pieceAt(square);
    if (selected !== null) {
      const move = destinations.get(square);
      if (move) {
        if (move.promotion) {
          setPendingPromotion({ from: move.from, to: move.to, color: chess.turn });
          return;
        }
        submitMove(move);
        return;
      }
      if (piece?.color === chess.turn) {
        setSelected(square === selected ? null : square);
        return;
      }
      setSelected(null);
      return;
    }
    if (piece?.color === chess.turn) setSelected(square);
  };

  const choosePromotion = (promotion: (typeof PROMOTION_PIECES)[number]) => {
    if (!pendingPromotion) return;
    const move = chess
      .movesFrom(pendingPromotion.from)
      .find((candidate) => candidate.to === pendingPromotion.to && candidate.promotion === promotion);
    setPendingPromotion(null);
    if (move) submitMove(move);
  };

  const order = orientation === "w"
    ? Array.from({ length: 64 }, (_, index) => index)
    : Array.from({ length: 64 }, (_, index) => 63 - index);

  const promoCoords = pendingPromotion
    ? displayCoords(pendingPromotion.to, orientation)
    : null;

  const arrowGeometry = allArrows.map((arrow, index) => {
    const fromSquare = parseSquare(arrow.from);
    const toSquare = parseSquare(arrow.to);
    const a = displayCoords(fromSquare, orientation);
    const b = displayCoords(toSquare, orientation);
    const x1 = (a.col + 0.5) * 12.5;
    const y1 = (a.row + 0.5) * 12.5;
    const x2 = (b.col + 0.5) * 12.5;
    const y2 = (b.row + 0.5) * 12.5;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    const startX = x1 + ux * 3;
    const startY = y1 + uy * 3;
    const endX = x2 - ux * 3.4;
    const endY = y2 - uy * 3.4;
    const headX = x2 - ux * 2.8;
    const headY = y2 - uy * 2.8;
    const perpX = -uy * 2.3;
    const perpY = ux * 2.3;
    return {
      id: index,
      x1: startX,
      y1: startY,
      endX,
      endY,
      points: `${headX + perpX},${headY + perpY} ${x2},${y2} ${headX - perpX},${headY - perpY}`,
      color: TONE_COLORS[arrow.tone ?? "signal"],
    };
  });

  return (
    <div
      className={cn("board-wrap select-none", dimmed && "opacity-60", className)}
      aria-label="Chess board"
    >
      <div className="board-grid" role="grid">
        {order.map((square, displayIndex) => {
          const piece = chess.board[square];
          const name = squareName(square);
          const isSelected = selected === square;
          const isDestination = destinations.has(square);
          const isCapture = isDestination && (Boolean(chess.board[square]) || Boolean(destinations.get(square)?.flags.enPassant));
          const isLast = lastMove && (lastMove.from === square || lastMove.to === square);
          const isCheck = activeCheck === name;
          const isHighlighted = highlightSquares.includes(name);
          const displayRow = Math.floor(displayIndex / 8);
          const displayCol = displayIndex % 8;
          const showFile = showCoords && !mini && displayRow === 7;
          const showRank = showCoords && !mini && displayCol === 0;

          return (
            <button
              key={square}
              type="button"
              role="gridcell"
              data-square={name}
              aria-label={`${name}${piece ? `, ${piece.color === "w" ? "white" : "black"} ${piece.type}` : ""}`}
              data-light={isLightSquare(square)}
              data-interactive={interactive}
              data-selected={isSelected}
              data-last-move={isLast}
              data-check={isCheck}
              data-hint={isHighlighted}
              className="board-square"
              onClick={() => handleSquare(square)}
            >
              {showRank && <span className="sq-coord sq-coord-rank">{8 - rankOf(square)}</span>}
              {showFile && <span className="sq-coord sq-coord-file">{String.fromCharCode(97 + fileOf(square))}</span>}
              {isDestination && (isCapture ? <span className="move-ring" /> : <span className="move-dot" />)}
              {piece && <PieceGlyph type={piece.type} color={piece.color} />}
            </button>
          );
        })}
      </div>

      {allArrows.length > 0 && (
        <svg className="board-arrow" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {arrowGeometry.map((arrow) => (
            <g key={arrow.id}>
              <line
                x1={arrow.x1}
                y1={arrow.y1}
                x2={arrow.endX}
                y2={arrow.endY}
                stroke={arrow.color}
                strokeWidth={1.7}
                strokeLinecap="round"
                opacity={0.92}
              />
              <polygon points={arrow.points} fill={arrow.color} opacity={0.92} />
            </g>
          ))}
        </svg>
      )}

      {pendingPromotion && promoCoords && (
        <div
          className="promo-panel"
          style={{
            top: `${Math.min(76, Math.max(4, promoCoords.row * 12.5 + 9))}%`,
            left: `clamp(8px, calc(${promoCoords.col * 12.5 + 6.25}% - 94px), calc(100% - 196px))`,
          }}
        >
          {PROMOTION_PIECES.map((promotion) => (
            <button
              key={promotion}
              type="button"
              className="promo-choice"
              aria-label={`Promote to ${promotion}`}
              onClick={() => choosePromotion(promotion)}
            >
              <PieceGlyph type={promotion} color={pendingPromotion.color} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
