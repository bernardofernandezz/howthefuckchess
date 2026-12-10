import {
  Chess,
  fileOf,
  isLightSquare,
  PROMOTION_PIECES,
  parseSquare,
  PIECE_NAMES,
  rankOf,
  slides,
  squareName,
  type Color,
  type Move,
  type Piece,
} from "@/lib/chess";
import { cn } from "@howthefuckchess/ui/lib/utils";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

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
  highlightSquares?: string[];
  showCoords?: boolean;
  className?: string;
  mini?: boolean;
}

const TONE_COLORS: Record<NonNullable<BoardArrow["tone"]>, string> = {
  signal: "#dcff5a",
  coral: "#ff7050",
  amber: "#efc765",
};

/** Arrows and circles drawn with the right mouse button, like on a real analysis board. */
interface Marks {
  arrows: BoardArrow[];
  circles: string[];
}

const NO_MARKS: Marks = { arrows: [], circles: [] };

interface Drag {
  pointerId: number;
  from: number;
  x: number;
  y: number;
  moved: boolean;
  wasSelected: boolean;
}

function displayCoords(square: number, orientation: Color) {
  const row = rankOf(square);
  const file = fileOf(square);
  return orientation === "w" ? { row, col: file } : { row: 7 - row, col: 7 - file };
}

function toggle<T>(list: T[], item: T, same: (a: T, b: T) => boolean) {
  return list.some((entry) => same(entry, item)) ? list.filter((entry) => !same(entry, item)) : [...list, item];
}

function arrowShape(arrow: BoardArrow, orientation: Color) {
  const a = displayCoords(parseSquare(arrow.from), orientation);
  const b = displayCoords(parseSquare(arrow.to), orientation);
  const x1 = (a.col + 0.5) * 12.5;
  const y1 = (a.row + 0.5) * 12.5;
  const x2 = (b.col + 0.5) * 12.5;
  const y2 = (b.row + 0.5) * 12.5;
  const length = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / length;
  const uy = (y2 - y1) / length;
  const headX = x2 - ux * 3.4;
  const headY = y2 - uy * 3.4;
  return {
    x1: x1 + ux * 2.5,
    y1: y1 + uy * 2.5,
    x2: headX + ux * 0.4,
    y2: headY + uy * 0.4,
    points: `${headX - uy * 2.6},${headY + ux * 2.6} ${x2 - ux * 0.8},${y2 - uy * 0.8} ${headX + uy * 2.6},${headY - ux * 2.6}`,
    color: TONE_COLORS[arrow.tone ?? "signal"],
  };
}

export function ChessBoard({
  fen,
  orientation = "w",
  interactive = true,
  onMove,
  lastMove,
  arrows = [],
  highlightSquares = [],
  showCoords = true,
  className,
  mini = false,
}: ChessBoardProps) {
  const chess = useMemo(() => new Chess(fen), [fen]);
  const [selected, setSelected] = useState<number | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: number; to: number; color: Color } | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [marks, setMarks] = useState<Marks>(NO_MARKS);
  const [focus, setFocus] = useState<number | null>(null);

  const gridRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const rightFrom = useRef<number | null>(null);
  const dropped = useRef<{ from: number; to: number } | null>(null);
  const previousBoard = useRef<(Piece | null)[]>(chess.board);
  // Read by the slide effect so flipping the board doesn't count as a new position.
  const orientationRef = useRef(orientation);
  orientationRef.current = orientation;

  const order = useMemo(
    () => Array.from({ length: 64 }, (_, index) => (orientation === "w" ? index : 63 - index)),
    [orientation],
  );
  const legal = useMemo(() => (selected === null ? [] : chess.movesFrom(selected)), [chess, selected]);
  const destinations = useMemo(() => new Map(legal.map((move) => [move.to, move])), [legal]);
  const checkSquare = chess.isCheck() ? chess.kingSquare(chess.turn) : null;
  const tabStop = focus ?? selected ?? order[0]!;

  // A new position clears anything half-done and slides the pieces that travelled.
  useLayoutEffect(() => {
    setSelected(null);
    setPendingPromotion(null);
    setMarks(NO_MARKS);

    const pairs = slides(previousBoard.current, chess.board);
    previousBoard.current = chess.board;
    const skip = dropped.current;
    dropped.current = null;
    const grid = gridRef.current;
    if (!grid || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const size = grid.getBoundingClientRect().width / 8;
    for (const [from, to] of pairs) {
      if (skip && skip.from === from && skip.to === to) continue; // already dropped there by hand
      const piece = grid.querySelector<SVGElement>(`[data-square="${squareName(to)}"] .piece`);
      if (!piece) continue;
      const a = displayCoords(from, orientationRef.current);
      const b = displayCoords(to, orientationRef.current);
      const offset = `translate(${(a.col - b.col) * size}px, ${(a.row - b.row) * size}px)`;
      piece.style.zIndex = "6";
      piece.animate([{ transform: offset }, { transform: "none" }], {
        duration: 190,
        easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      }).onfinish = () => piece.style.removeProperty("z-index");
    }
  }, [chess]);

  const squareAt = (x: number, y: number) => {
    const rect = gridRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const col = Math.floor(((x - rect.left) / rect.width) * 8);
    const row = Math.floor(((y - rect.top) / rect.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    return order[row * 8 + col]!;
  };

  const placeGhost = () => {
    const ghost = ghostRef.current;
    const rect = gridRef.current?.getBoundingClientRect();
    if (!ghost || !rect || !drag.current) return;
    const half = rect.width / 16;
    ghost.style.transform = `translate(${drag.current.x - rect.left - half}px, ${drag.current.y - rect.top - half}px)`;
  };

  useLayoutEffect(placeGhost, [dragFrom]);

  useEffect(() => {
    if (!interactive) {
      drag.current = null;
      setDragFrom(null);
      setSelected(null);
    }
  }, [interactive]);

  const play = (move: Move) => {
    setSelected(null);
    if (move.promotion) {
      setPendingPromotion({ from: move.from, to: move.to, color: chess.turn });
      return;
    }
    onMove?.(move);
  };

  const focusSquare = (square: number) => {
    setFocus(square);
    gridRef.current?.querySelector<HTMLElement>(`[data-square="${squareName(square)}"]`)?.focus();
  };

  const closePromotion = () => {
    if (!pendingPromotion) return;
    dropped.current = null;
    setPendingPromotion(null);
  };

  const choosePromotion = (promotion: (typeof PROMOTION_PIECES)[number]) => {
    if (!pendingPromotion) return;
    const move = chess
      .movesFrom(pendingPromotion.from)
      .find((candidate) => candidate.to === pendingPromotion.to && candidate.promotion === promotion);
    setPendingPromotion(null);
    // The picker unmounts under keyboard focus; hand focus back to the board.
    if (document.activeElement?.closest(".promo-panel")) focusSquare(pendingPromotion.to);
    if (move) onMove?.(move);
  };

  // Tap/click a piece, then a square. Shared by the mouse and the keyboard.
  const pick = (square: number) => {
    const move = destinations.get(square);
    if (move) return play(move);
    if (chess.pieceAt(square)?.color === chess.turn) return setSelected(square === selected ? null : square);
    setSelected(null);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const square = squareAt(event.clientX, event.clientY);
    if (square === null || !event.isPrimary || drag.current) return;
    if (event.button === 2) {
      if (!mini) rightFrom.current = square;
      return;
    }
    if (event.button !== 0) return;
    setMarks(NO_MARKS);
    if (pendingPromotion) return closePromotion();
    dropped.current = null; // a drop the parent rejected must not mute the next slide
    if (!interactive) return;
    if (chess.pieceAt(square)?.color !== chess.turn) return pick(square);

    // Own piece: select it now so the legal squares show while dragging.
    drag.current = {
      pointerId: event.pointerId,
      from: square,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      wasSelected: selected === square,
    };
    setSelected(square);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;
    if (!current.moved && Math.hypot(event.clientX - current.x, event.clientY - current.y) < 4) return;
    current.x = event.clientX;
    current.y = event.clientY;
    if (!current.moved) {
      current.moved = true;
      setDragFrom(current.from);
    }
    placeGhost();
    setHover(squareAt(event.clientX, event.clientY));
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button === 2) {
      const from = rightFrom.current;
      const to = squareAt(event.clientX, event.clientY);
      rightFrom.current = null;
      if (from === null || to === null) return;
      const a = squareName(from);
      const b = squareName(to);
      setMarks((current) =>
        from === to
          ? { ...current, circles: toggle(current.circles, a, (x, y) => x === y) }
          : { ...current, arrows: toggle(current.arrows, { from: a, to: b }, (x, y) => x.from === y.from && x.to === y.to) },
      );
      return;
    }

    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;
    drag.current = null;
    setDragFrom(null);
    setHover(null);
    if (!current.moved) {
      if (current.wasSelected) setSelected(null); // a second tap on the same piece lets it go
      return;
    }
    const target = squareAt(event.clientX, event.clientY);
    const move = chess.movesFrom(current.from).find((candidate) => candidate.to === target);
    if (move) {
      dropped.current = { from: move.from, to: move.to };
      play(move);
    } else if (target !== current.from) {
      setSelected(null);
    }
  };

  const onPointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== drag.current?.pointerId) return;
    drag.current = null;
    setDragFrom(null);
    setHover(null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    if (event.key === "Escape") {
      setSelected(null);
      closePromotion();
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      dropped.current = null;
      if (interactive) pick(tabStop);
      return;
    }
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    const index = order.indexOf(tabStop);
    const row = Math.min(7, Math.max(0, Math.floor(index / 8) + step[0]));
    const col = Math.min(7, Math.max(0, (index % 8) + step[1]));
    focusSquare(order[row * 8 + col]!);
  };

  const shapes = [...arrows, ...marks.arrows].map((arrow) => arrowShape(arrow, orientation));
  const promoCoords = pendingPromotion ? displayCoords(pendingPromotion.to, orientation) : null;
  const draggedPiece = dragFrom === null ? null : chess.pieceAt(dragFrom);

  return (
    <div
      className={cn("board-wrap select-none", className)}
      data-mini={mini}
      data-dragging={dragFrom !== null}
      // Thumbnails sit inside links: leave them the browser's own context menu.
      onContextMenu={mini ? undefined : (event) => event.preventDefault()}
    >
      <div
        ref={gridRef}
        className="board-grid"
        role="grid"
        aria-label="Chess board"
        data-interactive={interactive}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onKeyDown={onKeyDown}
      >
        {Array.from({ length: 8 }, (_, row) => (
          <div key={row} role="row" className="contents">
            {order.slice(row * 8, row * 8 + 8).map((square, col) => {
              const piece = chess.board[square];
              const name = squareName(square);
              const destination = destinations.get(square);
              const capture = Boolean(destination && (piece || destination.flags.enPassant));
              const showFile = showCoords && !mini && row === 7;
              const showRank = showCoords && !mini && col === 0;

              return (
                <button
                  key={square}
                  type="button"
                  role="gridcell"
                  tabIndex={interactive && square === tabStop ? 0 : -1}
                  onFocus={() => setFocus(square)}
                  data-square={name}
                  aria-label={`${name}${piece ? `, ${piece.color === "w" ? "white" : "black"} ${PIECE_NAMES[piece.type]}` : ""}`}
                  aria-selected={selected === square}
                  data-light={isLightSquare(square)}
                  data-movable={interactive && piece?.color === chess.turn}
                  data-selected={selected === square}
                  data-last-move={Boolean(lastMove && (lastMove.from === square || lastMove.to === square))}
                  data-check={checkSquare === square}
                  data-hint={highlightSquares.includes(name)}
                  data-drop={hover === square && Boolean(destination)}
                  data-lifted={dragFrom === square}
                  className="board-square"
                >
                  {showRank && <span className="sq-coord sq-coord-rank">{8 - rankOf(square)}</span>}
                  {showFile && <span className="sq-coord sq-coord-file">{String.fromCharCode(97 + fileOf(square))}</span>}
                  {destination && <span className={capture ? "move-ring" : "move-dot"} />}
                  {piece && <PieceGlyph type={piece.type} color={piece.color} />}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {(shapes.length > 0 || marks.circles.length > 0) && (
        <svg className="board-arrow" viewBox="0 0 100 100" aria-hidden="true">
          {marks.circles.map((name) => {
            const { row, col } = displayCoords(parseSquare(name), orientation);
            return (
              <circle
                key={name}
                cx={(col + 0.5) * 12.5}
                cy={(row + 0.5) * 12.5}
                r={5.6}
                fill="none"
                stroke={TONE_COLORS.signal}
                strokeWidth={0.9}
                opacity={0.9}
              />
            );
          })}
          {shapes.map((shape, index) => (
            <g key={index} opacity={0.85}>
              <line x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2} stroke={shape.color} strokeWidth={2.2} strokeLinecap="round" />
              <polygon points={shape.points} fill={shape.color} strokeLinejoin="round" />
            </g>
          ))}
        </svg>
      )}

      {draggedPiece && (
        <div ref={ghostRef} className="drag-ghost" aria-hidden="true">
          <PieceGlyph type={draggedPiece.type} color={draggedPiece.color} />
        </div>
      )}

      {pendingPromotion && promoCoords && (
        <div
          className="promo-panel"
          role="dialog"
          aria-label="Choose a piece to promote to"
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            focusSquare(pendingPromotion.from);
            closePromotion();
          }}
          style={{
            top: `${Math.min(76, Math.max(4, promoCoords.row * 12.5 + 9))}%`,
            left: `clamp(8px, calc(${promoCoords.col * 12.5 + 6.25}% - 94px), calc(100% - 196px))`,
          }}
        >
          {PROMOTION_PIECES.map((promotion, index) => (
            <button
              key={promotion}
              type="button"
              autoFocus={index === 0}
              className="promo-choice"
              aria-label={`Promote to ${PIECE_NAMES[promotion]}`}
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
