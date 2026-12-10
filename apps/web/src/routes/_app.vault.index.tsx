import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Archive, Check, Clock3, Crown, Sparkles } from "lucide-react";
import { useMemo } from "react";

import { ChessBoard } from "@/components/chess/board";
import { PageHeader, StatBlock } from "@/components/page-kit";
import { parsePgn } from "@/lib/chess";
import { VAULT_GAMES } from "@/lib/content/vault";
import { useProgress } from "@/lib/progress";
import { replayPosition } from "@/lib/replay";

export const Route = createFileRoute("/_app/vault/")({
  component: Vault,
});

const DIFFICULTY_LABEL: Record<string, string> = {
  starter: "Starter",
  classic: "Classic",
  deep: "Deep end",
};

function Vault() {
  const { state } = useProgress();
  const opened = Object.keys(state.vaultOpened).length;
  const quizCount = VAULT_GAMES.reduce(
    (total, game) => total + game.moments.filter((moment) => moment.quiz).length,
    0,
  );

  const cards = useMemo(
    () =>
      VAULT_GAMES.map((game) => {
        const { moves } = parsePgn(game.pgn);
        const moment = game.moments[Math.min(1, game.moments.length - 1)] ?? game.moments[0];
        const position = replayPosition(moves, moment?.ply ?? 0);
        return { game, position, plies: moves.length, moment };
      }),
    [],
  );

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-7 md:px-7 md:py-9">
      <PageHeader
        eyebrow="The Vault · four games · zero filler"
        title={
          <>
            Old games.
            <br className="hidden sm:block" /> Current <span className="serif-italic font-normal text-[var(--coral)]">violence.</span>
          </>
        }
        lede="The classics are not museum pieces. They are the cleanest examples of an idea you are still learning. Replay them move by move, stop where it gets interesting, and answer the question the position is asking."
        aside={
          <div className="surface flex items-center gap-5 px-5 py-4">
            <StatBlock label="Opened" value={`${opened}/${VAULT_GAMES.length}`} accent />
            <div className="h-8 w-px bg-[var(--line)]" />
            <StatBlock label="Guess-the-move" value={quizCount} detail="Moments with a quiz" />
          </div>
        }
      />

      <div className="mt-7 grid gap-4 md:grid-cols-2">
        {cards.map(({ game, position, plies, moment }) => {
          const visited = Boolean(state.vaultOpened[game.id]);
          return (
            <Link
              key={game.id}
              to="/vault/$gameId"
              params={{ gameId: game.id }}
              className="surface group relative overflow-hidden transition-colors hover:border-[var(--line-strong)]"
            >
              <span className="absolute inset-x-0 top-0 z-10 h-[2px]" style={{ background: game.accent }} />
              <div className="relative p-2.5 pb-0">
                <div
                  className="relative overflow-hidden rounded-lg p-4 md:p-5"
                  style={{
                    background: `radial-gradient(120% 120% at 50% 0%, ${game.accent}18 0%, transparent 65%), #0c0e09`,
                  }}
                >
                  <div className="mx-auto w-[min(100%,300px)]">
                    <ChessBoard
                      fen={position.fen}
                      lastMove={position.last}
                      interactive={false}
                      showCoords={false}
                      mini
                      className="shadow-xl"
                    />
                  </div>
                  <div className="absolute left-4 top-4 flex flex-col gap-1.5">
                    <span
                      className="rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] backdrop-blur-sm"
                      style={{ borderColor: `${game.accent}55`, background: "#090a07bb", color: game.accent }}
                    >
                      {DIFFICULTY_LABEL[game.difficulty]}
                    </span>
                    {visited && (
                      <span className="flex items-center gap-1 rounded-full border border-[var(--signal)]/40 bg-[#090a07bb] px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.08em] text-[var(--signal)] backdrop-blur-sm">
                        <Check size={8} strokeWidth={3} /> Studied
                      </span>
                    )}
                  </div>
                  <span className="absolute bottom-4 right-4 rounded-full border border-white/10 bg-[#090a07cc] px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.08em] text-[var(--muted)] backdrop-blur-sm">
                    {moment ? `Ply ${moment.ply} · ${moment.title}` : `${plies} plies`}
                  </span>
                </div>
              </div>

              <div className="p-4 md:p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[var(--muted-2)]">
                    {game.event} · {game.year}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-[var(--muted-2)]">
                    <Clock3 size={9} /> {Math.ceil(plies / 2)} moves
                  </span>
                </div>
                <h2 className="mt-1.5 text-[21px] font-semibold leading-tight tracking-[-0.035em] text-[var(--bone)]">
                  {game.title}
                </h2>
                <p className="mt-0.5 truncate text-[11.5px] text-[var(--muted)]">{game.players}</p>
                <p className="mt-2.5 line-clamp-3 text-[12.5px] leading-relaxed text-[var(--muted)]">{game.blurb}</p>
                <div className="mt-3.5 flex items-center justify-between border-t border-[var(--line)] pt-3">
                  <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--muted-2)]">
                    <Sparkles size={10} /> {game.moments.length} moments
                  </span>
                  <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-[var(--bone-dim)] group-hover:text-[var(--bone)]">
                    Open the game <ArrowRight size={11} className="transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <div className="surface flex items-start gap-3 p-4">
          <Archive size={15} className="mt-0.5 shrink-0 text-[var(--sage)]" />
          <p className="text-[12px] leading-relaxed text-[var(--muted)]">
            <span className="font-medium text-[var(--bone)]">Read the room.</span> Every game is replayed from the
            start, one ply at a time, with the move list and the board in agreement.
          </p>
        </div>
        <div className="surface flex items-start gap-3 p-4">
          <Crown size={15} className="mt-0.5 shrink-0 text-[var(--amber)]" />
          <p className="text-[12px] leading-relaxed text-[var(--muted)]">
            <span className="font-medium text-[var(--bone)]">Guess the move.</span> The quizzes are not trivia. They
            ask you to choose the move that keeps the combination alive.
          </p>
        </div>
        <div className="surface flex items-start gap-3 p-4">
          <Sparkles size={15} className="mt-0.5 shrink-0 text-[var(--coral)]" />
          <p className="text-[12px] leading-relaxed text-[var(--muted)]">
            <span className="font-medium text-[var(--bone)]">40 XP per first visit.</span> The Vault is not a
            grind. It is the part of chess that makes people fall in love with it.
          </p>
        </div>
      </div>
    </div>
  );
}
