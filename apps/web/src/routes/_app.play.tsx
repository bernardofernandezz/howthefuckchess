import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Bot,
  Brain,
  Check,
  Flag,
  Flame,
  Lightbulb,
  RefreshCcw,
  Shield,
  Swords,
  Undo2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { ChessBoard, type BoardArrow } from "@/components/chess/board";
import { PageHeader, StatBlock } from "@/components/page-kit";
import { PieceGlyph } from "@/components/chess/piece-glyph";
import { Chess, imbalance, opposite, squareName, START_FEN, type Color, type GameStatus, type Move } from "@/lib/chess";
import { BOTS, chooseBotMove, evalToPercent, evaluate, findBestMove, judgeMove, type BotId } from "@/lib/engine";
import { playSound } from "@/lib/sound";
import { useProgress } from "@/lib/progress";

export const Route = createFileRoute("/_app/play")({
  component: Play,
});

interface PlayedMove {
  san: string;
  color: Color;
}

type SidePreference = Color | "random";

const SIDES: { id: SidePreference; label: string }[] = [
  { id: "w", label: "White" },
  { id: "b", label: "Black" },
  { id: "random", label: "Random" },
];

const STATUS_COPY: Record<string, string> = {
  checkmate: "Checkmate.",
  stalemate: "Stalemate. Nobody wins. Everybody sulks.",
  insufficient: "Insufficient material. The board runs out of arguments.",
  "fifty-move": "Fifty moves without progress. A draw by exhaustion.",
  check: "Check.",
  playing: "In progress.",
};

function Play() {
  const { state, recordGame } = useProgress();
  const [botId, setBotId] = useState<BotId | null>(null);
  const [preferredSide, setPreferredSide] = useState<SidePreference>("w");
  const [userColor, setUserColor] = useState<Color>("w");
  const [flipped, setFlipped] = useState(false);
  const [fen, setFen] = useState(START_FEN);
  const [moves, setMoves] = useState<PlayedMove[]>([]);
  const [lastMove, setLastMove] = useState<{ from: number; to: number } | null>(null);
  const [status, setStatus] = useState<GameStatus>("playing");
  const [thinking, setThinking] = useState(false);
  const [result, setResult] = useState<"win" | "loss" | "draw" | null>(null);
  const [coach, setCoach] = useState<string | null>(null);
  const [coachTone, setCoachTone] = useState<"good" | "bad" | "meh">("meh");
  const [hint, setHint] = useState<{ arrow: BoardArrow; text: string } | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const timer = useRef<number | null>(null);
  const recorded = useRef(false);

  const bot = BOTS.find((item) => item.id === botId) ?? null;
  const evalPercent = useMemo(() => evalToPercent(evaluate(new Chess(fen))), [fen]);
  const position = useMemo(() => new Chess(fen), [fen]);
  const userTurn = position.turn === userColor;
  const botColor = opposite(userColor);
  const orientation = flipped ? botColor : userColor;
  const material = imbalance(position.board);
  const live = !result && !thinking && userTurn;
  // Each strip belongs to a player; flipping the board only swaps which edge it sits on.
  const players = {
    [userColor]: {
      name: state.profile?.name || "You",
      detail: live ? "Your move" : result ? "Game over" : "Waiting",
      color: userColor,
      active: live,
    },
    [botColor]: { name: bot?.name ?? "Bot", detail: `Bot · ${bot?.rating ?? ""}`, color: botColor, active: thinking },
  } as Record<Color, { name: string; detail: string; color: Color; active: boolean }>;
  const gameRecord = botId ? state.botGames[botId] : null;

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  const clearTimer = () => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const startGame = (id: BotId) => {
    clearTimer();
    const color: Color = preferredSide === "random" ? (Math.random() < 0.5 ? "w" : "b") : preferredSide;
    setBotId(id);
    setUserColor(color);
    setFlipped(false);
    setFen(START_FEN);
    setMoves([]);
    setLastMove(null);
    setStatus("playing");
    setThinking(false);
    setResult(null);
    setCoach(null);
    setHint(null);
    setConfirmResign(false);
    recorded.current = false;
    playSound("select", state.sound);
    // The bot has White: it opens after a short beat.
    if (color === "b") {
      setThinking(true);
      timer.current = window.setTimeout(() => botTurn(START_FEN, id, "w"), 700);
    }
  };

  const closeGame = () => {
    clearTimer();
    setBotId(null);
    setResult(null);
    setThinking(false);
    setMoves([]);
    setFen(START_FEN);
    setLastMove(null);
    setCoach(null);
    setHint(null);
    setConfirmResign(false);
    recorded.current = false;
  };

  const conclude = (board: Chess, finalStatus: GameStatus, forcedResult?: "win" | "loss" | "draw") => {
    clearTimer();
    setThinking(false);
    setStatus(finalStatus);
    let outcome: "win" | "loss" | "draw";
    if (forcedResult) outcome = forcedResult;
    // The side to move is the side that got mated.
    else if (finalStatus === "checkmate") outcome = board.turn === userColor ? "loss" : "win";
    else outcome = "draw";
    setResult(outcome);
    playSound("gameover", state.sound);
    if (!recorded.current && botId) {
      recorded.current = true;
      recordGame({ bot: botId, result: outcome, title: bot?.name ?? "Sparring game" });
    }
  };

  const botTurn = (currentFen: string, id: BotId, color: Color) => {
    const board = new Chess(currentFen);
    const choice = chooseBotMove(currentFen, id);
    if (!choice) {
      const next = board.status();
      conclude(board, next, next === "checkmate" ? "win" : "draw");
      return;
    }
    const applied = board.move({ from: choice.from, to: choice.to, promotion: choice.promotion });
    if (!applied) return;
    setFen(board.fen());
    setLastMove({ from: applied.from, to: applied.to });
    setMoves((current) => [...current, { san: applied.san ?? "", color }]);
    setThinking(false);
    playSound(applied.flags.capture ? "capture" : "move", state.sound);
    const nextStatus = board.status();
    setStatus(nextStatus);
    if (board.isGameOver()) conclude(board, nextStatus);
  };

  const handleMove = (move: Move) => {
    if (!botId || result || thinking || !userTurn) return;
    const beforeFen = fen;
    const board = new Chess(fen);
    const applied = board.move({ from: move.from, to: move.to, promotion: move.promotion });
    if (!applied) return;

    setHint(null);
    setConfirmResign(false);
    setFen(board.fen());
    setLastMove({ from: applied.from, to: applied.to });
    setMoves((current) => [...current, { san: applied.san ?? "", color: userColor }]);
    playSound(applied.flags.capture ? "capture" : "move", state.sound);

    const nextStatus = board.status();
    setStatus(nextStatus);
    setCoach(null);

    if (board.isGameOver()) {
      conclude(board, nextStatus);
      return;
    }

    setThinking(true);
    timer.current = window.setTimeout(() => {
      botTurn(board.fen(), botId, botColor);
    }, 520 + Math.random() * 420);

    // The coach looks at the position without stopping the game.
    window.setTimeout(() => {
      const verdict = judgeMove(beforeFen, board.fen(), applied.san ?? "Your move");
      setCoach(verdict.message);
      setCoachTone(verdict.isGood ? "good" : verdict.isBlunder ? "bad" : "meh");
    }, 80);
  };

  const askCoach = () => {
    if (!botId || result || !userTurn) return;
    const best = findBestMove(fen, 2);
    if (!best.move) return;
    const board = new Chess(fen);
    const san = board.san(best.move);
    setHint({
      arrow: {
        from: squareName(best.move.from),
        to: squareName(best.move.to),
        tone: "signal",
      },
      text: `The engine would play ${san}. It is not the only move, but it is a move that does not lose anything.`,
    });
  };

  const canTakeBack = moves.some((move) => move.color === userColor);

  const resign = () => {
    if (!confirmResign) {
      setConfirmResign(true);
      return;
    }
    const board = new Chess(fen);
    conclude(board, board.status(), "loss");
  };

  const undo = () => {
    if (!botId || thinking || !canTakeBack) return;
    // Take back the last pair: bot reply + user move.
    const newMoves = [...moves];
    newMoves.pop();
    if (newMoves[newMoves.length - 1]?.color === userColor) newMoves.pop();
    const board = new Chess();
    for (const item of newMoves) {
      const applied = board.move(item.san);
      if (!applied) break;
    }
    clearTimer();
    setMoves(newMoves);
    setFen(board.fen());
    setLastMove(null);
    setStatus(board.status());
    setResult(null);
    setThinking(false);
    setCoach(null);
    setHint(null);
    recorded.current = false;
  };

  if (!bot) {
    return (
      <div className="mx-auto w-full max-w-[1180px] px-4 py-7 md:px-7 md:py-9">
        <PageHeader
          title="Play a bot"
          lede="Play full games against bots of increasing strength. Your record against each one is saved."
          meta="4 bots"
          aside={
            <div className="surface flex items-center gap-5 px-5 py-4">
              <StatBlock label="Games" value={state.games.played} accent />
              <div className="h-8 w-px bg-[var(--line)]" />
              <StatBlock label="Record" value={`${state.games.wins}W · ${state.games.draws}D · ${state.games.losses}L`} />
            </div>
          }
        />

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <p className="text-[14px] font-medium text-[var(--bone)]">You play</p>
          <div className="flex gap-1.5" role="radiogroup" aria-label="Your colour">
            {SIDES.map((side) => (
              <button
                key={side.id}
                type="button"
                role="radio"
                aria-checked={preferredSide === side.id}
                data-active={preferredSide === side.id}
                className="chip"
                onClick={() => setPreferredSide(side.id)}
              >
                {side.id !== "random" && <PieceGlyph type="k" color={side.id} className="h-4 w-4" />}
                {side.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {BOTS.map((profile, index) => {
            const record = state.botGames[profile.id] ?? { played: 0, wins: 0, losses: 0, draws: 0 };
            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => startGame(profile.id)}
                className="surface group relative overflow-hidden p-5 text-left transition-colors hover:border-[var(--line-strong)]"
              >
                <span className="absolute inset-x-0 top-0 h-[2px] opacity-70" style={{ background: profile.color }} />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="grid h-11 w-11 place-items-center rounded-[var(--radius-tile)] border font-mono text-[13px]"
                      style={{ borderColor: `${profile.color}55`, background: `${profile.color}12`, color: profile.color }}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <p className="text-[17px] font-semibold tracking-[-0.03em] text-[var(--bone)]">{profile.name}</p>
                      <p className="mt-0.5 label text-[var(--muted-2)]">
                        {profile.rating} · {profile.tagline}
                      </p>
                    </div>
                  </div>
                  <ArrowRight size={16} className="mt-1 text-[var(--muted-2)] transition-transform group-hover:translate-x-0.5" />
                </div>
                <p className="mt-4 max-w-md text-[13px] leading-relaxed text-[var(--muted)]">{profile.description}</p>
                <div className="mt-4 flex items-center justify-between border-t border-[var(--line)] pt-3 label text-[var(--muted-2)]">
                  <span>{record.played ? `${record.played} games · ${record.wins} wins` : "Unplayed"}</span>
                  <span className="flex items-center gap-1.5"><Swords size={11} /> Play</span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-[1.4fr_1fr]">
          <div className="surface flex items-start gap-3 p-4">
            <Shield size={17} className="mt-0.5 shrink-0 text-[var(--signal)]" />
            <p className="text-[12.5px] leading-relaxed text-[var(--muted)]">
              <span className="font-medium text-[var(--bone)]">How it works.</span> Pick a colour and an opponent. There
              is no clock. Drag or tap pieces to move, right-click to draw arrows, and take back moves while the game is in
              progress. Every result is saved to your record.
            </p>
          </div>
          <div className="surface flex items-center justify-between p-4">
            <div>
              <p className="eyebrow">For reference</p>
              <p className="mt-1 text-[13px] text-[var(--bone)]">Puzzle rating {state.puzzleRating}</p>
            </div>
            <div className="text-right">
              <p className="label text-[var(--muted-2)]">Win rate</p>
              <p className="mt-1 text-xl font-semibold text-[var(--signal)]">
                {state.games.played ? `${Math.round((state.games.wins / state.games.played) * 100)}%` : "—"}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const paired = [];
  for (let index = 0; index < moves.length; index += 2) {
    paired.push({ white: moves[index], black: moves[index + 1] });
  }

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-5 md:px-7 md:py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={closeGame} className="btn btn-ghost btn-sm px-0">
          <ArrowLeft size={14} /> Choose another opponent
        </button>
        <div className="flex items-center gap-2">
          <span className="tag" style={{ color: bot.color, borderColor: `${bot.color}44` }}>
            <Bot size={10} /> {bot.name} · {bot.rating}
          </span>
          <span className={`tag ${thinking ? "tag-signal animate-pulse" : ""}`}>
            {thinking ? <Brain size={10} /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
            {thinking ? "Thinking" : STATUS_COPY[status] ?? "In progress"}
          </span>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_330px]">
        <section className="surface-raised relative overflow-hidden p-3 md:p-4">
          <div className="mx-auto flex w-full max-w-[600px] gap-2.5">
            <div className="relative my-9 w-2 shrink-0 overflow-hidden rounded-full bg-[var(--ink)]" title={`White ${Math.round(evalPercent)}%`}>
              <div
                className={`absolute inset-x-0 bg-[var(--bone)] transition-[height] duration-500 ${orientation === "w" ? "bottom-0" : "top-0"}`}
                style={{ height: `${evalPercent}%` }}
              />
              <div className="absolute inset-x-0 top-1/2 h-px bg-[var(--muted-2)]" />
            </div>
            <div className="min-w-0 flex-1">
              <PlayerStrip {...players[opposite(orientation)]} material={material} />
              <ChessBoard
                fen={fen}
                orientation={orientation}
                interactive={live}
                onMove={handleMove}
                lastMove={lastMove}
                arrows={hint ? [hint.arrow] : []}
              />
              <div className="mt-2 flex items-center justify-between gap-3">
                <PlayerStrip {...players[orientation]} material={material} />
                <button
                  type="button"
                  className="icon-btn shrink-0"
                  onClick={() => setFlipped((current) => !current)}
                  aria-label="Flip board"
                  title="Flip board"
                >
                  <ArrowUpDown size={14} />
                </button>
              </div>
            </div>
          </div>

          {result && (
            <div className="absolute inset-0 z-20 grid place-items-center bg-[#090a07]/78 p-5 backdrop-blur-sm">
              <div className="enter-up w-full max-w-sm rounded-[var(--radius-tile)] border border-[var(--line-strong)] bg-[var(--surface)] p-5 text-center shadow-2xl">
                <span className={`tag ${result === "win" ? "tag-signal" : result === "loss" ? "tag-coral" : ""}`}>
                  {result === "win" ? <Flame size={10} /> : result === "loss" ? <Flag size={10} /> : <Shield size={10} />}
                  {result === "win" ? "You won" : result === "loss" ? "The bot won" : "Draw"}
                </span>
                <h2 className="display mt-3 text-[28px] text-[var(--bone)]">
                  {result === "win" ? "The board agrees." : result === "loss" ? "It happens." : "Nobody blinked."}
                </h2>
                <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--muted)]">
                  {result === "win"
                    ? "You converted. The record has been updated, and the bot will remember nothing."
                    : result === "loss"
                      ? "The position was honest with you. That is still useful. Go again, or take the lesson back to the map."
                      : "A draw is a result. In a lot of positions, it is the correct one."}
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <button type="button" className="btn btn-primary" onClick={() => { if (botId) startGame(botId); }}>
                    <RefreshCcw size={14} /> Rematch
                  </button>
                  <button type="button" className="btn btn-outline" onClick={closeGame}>
                    Choose another opponent
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        <aside className="space-y-3">
          <div className="surface p-4">
            <div className="flex items-center gap-3">
              <span
                className="grid h-10 w-10 place-items-center rounded-[var(--radius-tile)] border font-mono text-[11px]"
                style={{ borderColor: `${bot.color}55`, background: `${bot.color}12`, color: bot.color }}
              >
                {bot.rating}
              </span>
              <div>
                <p className="text-[14px] font-semibold text-[var(--bone)]">{bot.name}</p>
                <p className="label text-[var(--muted-2)]">{bot.tagline}</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[var(--line)] pt-3">
              <StatBlock label="Games" value={gameRecord?.played ?? 0} />
              <StatBlock label="Wins" value={gameRecord?.wins ?? 0} accent />
              <StatBlock label="Losses" value={gameRecord?.losses ?? 0} />
            </div>
          </div>

          <div className="surface p-4">
            <div className="flex items-center justify-between">
              <p className="eyebrow">The coach</p>
            </div>
            <p className={`mt-2 text-[12.5px] leading-[1.7] ${coachTone === "bad" ? "text-[var(--coral)]" : coachTone === "good" ? "text-[var(--bone-dim)]" : "text-[var(--muted)]"}`}>
              {coach ?? "Play a move. I will tell you what it did to the position — not what a computer would have done."}
            </p>
            {hint && (
              <p className="mt-3 rounded-[var(--radius-tile)] border border-[var(--signal)]/25 bg-[var(--signal)]/[0.05] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--bone-dim)]">
                {hint.text}
              </p>
            )}
            <button
              type="button"
              className="btn btn-outline btn-sm mt-3 w-full"
              onClick={askCoach}
              disabled={!live}
            >
              <Lightbulb size={13} /> Ask the coach
            </button>
          </div>

          <div className="surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
              <p className="eyebrow">Scoresheet</p>
              <span className="font-mono text-[9px] text-[var(--muted-2)]">{moves.length} plies</span>
            </div>
            <div className="max-h-[230px] overflow-y-auto p-2">
              {paired.length === 0 && (
                <p className="px-3 py-6 text-center label text-[var(--muted-2)]">
                  The board is still clean.
                </p>
              )}
              {paired.map((pair, index) => (
                <div key={index} className="flex items-center gap-1 rounded px-1 py-0.5 font-mono text-[11px] hover:bg-white/[0.025]">
                  <span className="w-6 text-right text-[9px] text-[var(--muted-2)]">{index + 1}.</span>
                  <span className="min-w-[54px] px-1.5 text-[var(--bone-dim)]">{pair.white?.san}</span>
                  <span className="min-w-[54px] px-1.5 text-[var(--muted)]">{pair.black?.san ?? ""}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1.5 border-t border-[var(--line)] p-2">
              <button type="button" className="btn btn-ghost btn-sm flex-1" onClick={undo} disabled={!canTakeBack || thinking || Boolean(result)}>
                <Undo2 size={13} /> Take back
              </button>
              <button
                type="button"
                className={`btn btn-sm flex-1 ${confirmResign ? "btn-coral" : "btn-ghost"}`}
                onClick={resign}
                disabled={Boolean(result)}
              >
                <Flag size={13} /> {confirmResign ? "Confirm" : "Resign"}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between px-1 label text-[var(--muted-2)]">
            <span className="flex items-center gap-1.5"><Check size={10} /> Local game</span>
            <span>{state.sound ? "Sound on" : "Sound off"}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** Who sits on one side of the board, with what they have captured and the point lead. */
function PlayerStrip({
  name,
  detail,
  color,
  material,
  active,
}: {
  name: string;
  detail: string;
  color: Color;
  material: ReturnType<typeof imbalance>;
  active: boolean;
}) {
  // A side shows the opponent's pieces it is up by.
  const ahead = material[color];
  const lead = color === "w" ? material.score : -material.score;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5 py-2">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[var(--board-light)]">
        <PieceGlyph type="k" color={color} className="h-6 w-6" />
      </span>
      <div className="min-w-0">
        <p className="flex items-center gap-2 truncate text-[13.5px] font-semibold text-[var(--bone)]">
          {name}
          {active && <span className="h-1.5 w-1.5 rounded-full bg-[var(--signal)]" aria-hidden="true" />}
        </p>
        <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--muted-2)]">
          <span className="truncate">{detail}</span>
          {ahead.length > 0 && (
            <span className="piece-row pl-1" aria-label={`Up ${ahead.length} piece${ahead.length === 1 ? "" : "s"}`}>
              {ahead.map((type, index) => (
                <PieceGlyph key={index} type={type} color={opposite(color)} />
              ))}
            </span>
          )}
          {lead > 0 && <span className="tabular font-medium text-[var(--bone-dim)]">+{lead}</span>}
        </div>
      </div>
    </div>
  );
}
