import type { VaultGame } from "./types";

export const VAULT_GAMES: VaultGame[] = [
  {
    id: "opera",
    title: "The Opera Game",
    players: "Paul Morphy vs. Duke Karl / Count Isouard",
    year: "1858",
    event: "Paris Opera House",
    result: "1–0",
    blurb:
      "Morphy played this during an evening at the opera. It is seventeen moves of pure development: every piece joins, nothing is wasted, and the queen is spent like loose change.",
    difficulty: "starter",
    accent: "#dcff5a",
    pgn:
      "1.e4 e5 2.Nf3 d6 3.d4 Bg4 4.dxe5 Bxf3 5.Qxf3 dxe5 6.Bc4 Nf6 7.Qb3 Qe7 8.Nc3 c6 9.Bg5 b5 10.Nxb5 cxb5 11.Bxb5+ Nbd7 12.O-O-O Rd8 13.Rxd7 Rxd7 14.Rd1 Qe6 15.Bxd7+ Nxd7 16.Qb8+ Nxb8 17.Rd8#",
    moments: [
      {
        ply: 20,
        title: "A knight for a tempo",
        note: "Morphy gives a knight on b5 to tear open the c-file and keep Black's king in the middle. Material is not the scoreboard yet; time is.",
      },
      {
        ply: 30,
        title: "The queen is bait",
        note: "Black has survived the first wave. Morphy finishes with a queen sacrifice that deflects the last defender of d8.",
        quiz: {
          prompt: "White to move. How does Morphy force mate in two?",
          options: [
            {
              san: "Qb8+",
              correct: true,
              why: "Qb8+!! deflects the knight from d7. After Nxb8, Rd8# is mate. The queen was never the point.",
            },
            {
              san: "Qxe6+",
              correct: false,
              why: "It wins the queen, but Black's king escapes and the game continues. Morphy wants the king, not the material.",
            },
            {
              san: "Rd8+",
              correct: false,
              why: "Black's rook on d7 simply takes it. Checks are only forcing if the opponent has no good answer.",
            },
          ],
        },
      },
      {
        ply: 32,
        title: "The last defender leaves",
        note: "The knight takes the queen and leaves d8 unguarded. Morphy's rook delivers the quietest, loudest mate in chess.",
      },
    ],
  },
  {
    id: "immortal",
    title: "The Immortal Game",
    players: "Adolf Anderssen vs. Lionel Kieseritzky",
    year: "1851",
    event: "London, casual game",
    result: "1–0",
    blurb:
      "Anderssen sacrifices a bishop, both rooks, and finally the queen — and still mates. Playing through it feels less like chess and more like watching someone set fire to their own furniture to light a candle.",
    difficulty: "classic",
    accent: "#ff7050",
    pgn:
      "1.e4 e5 2.f4 exf4 3.Bc4 Qh4+ 4.Kf1 b5 5.Bxb5 Nf6 6.Nf3 Qh6 7.d3 Nh5 8.Nh4 Qg5 9.Nf5 c6 10.g4 Nf6 11.Rg1 cxb5 12.h4 Qg6 13.h5 Qg5 14.Qf3 Ng8 15.Bxf4 Qf6 16.Nc3 Bc5 17.Nd5 Qxb2 18.Bd6 Bxg1 19.e5 Qxa1+ 20.Ke2 Na6 21.Nxg7+ Kd8 22.Qf6+ Nxf6 23.Be7#",
    moments: [
      {
        ply: 35,
        title: "The bishop walks into the fire",
        note: "18.Bd6!! blocks the black queen's defence of g7 and offers a bishop. Anderssen has already decided that his own rooks are expendable.",
        quiz: {
          prompt: "Black to move. What is White's point after 18.Bd6?",
          options: [
            {
              san: "Bxg1",
              correct: true,
              why: "Black accepts the rook, but 19.e5! traps the queen and opens the a1–h8 diagonal for the bishop. The sacrifice buys exactly the tempo White needs.",
            },
            {
              san: "Qxb2",
              correct: false,
              why: "Grabbing the b2 pawn is too slow. White's attack arrives first with e5 and Nxg7+.",
            },
            {
              san: "cxb5",
              correct: false,
              why: "Black is already behind in the race. Taking the bishop on b5 does nothing about White's pieces aimed at the king.",
            },
          ],
        },
      },
      {
        ply: 40,
        title: "A queen for a diagonal",
        note: "21.Nxg7+ starts the final combination. The knight clears the e-file and the bishop finds its diagonal. Every remaining white piece has a job.",
        quiz: {
          prompt: "White to move. Which move begins the forced mate?",
          options: [
            {
              san: "Nxg7+",
              correct: true,
              why: "Nxg7+ forces the king to d8 and clears the way for Qf6+. The rest is a forced sequence: Qf6+ Nxf6 Be7#.",
            },
            {
              san: "Qf6",
              correct: false,
              why: "Nxf6 simply captures the queen. A sacrifice has to be forcing; this one isn't yet.",
            },
            {
              san: "Nf6+",
              correct: false,
              why: "The knight on d5 cannot reach f6, and Black's king is not in check. The move does not exist.",
            },
          ],
        },
      },
      {
        ply: 44,
        title: "Mate with the least valuable piece",
        note: "After 22.Qf6+!! Nxf6, the black knight leaves e7. 23.Be7# is mate. The queen gave her life so a bishop could take the last square.",
      },
    ],
  },
  {
    id: "evergreen",
    title: "The Evergreen Game",
    players: "Adolf Anderssen vs. Jean Dufresne",
    year: "1852",
    event: "Berlin, casual game",
    result: "1–0",
    blurb:
      "Anderssen's other immortal. A queen sacrifice, a quiet rook move that computers still love, and a final position where every white piece is doing something illegal to the black king.",
    difficulty: "classic",
    accent: "#91a988",
    pgn:
      "1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4 Bxb4 5.c3 Ba5 6.d4 exd4 7.O-O d3 8.Qb3 Qf6 9.e5 Qg6 10.Re1 Nge7 11.Ba3 b5 12.Qxb5 Rb8 13.Qa4 Bb6 14.Nbd2 Bb7 15.Ne4 Qf5 16.Bxd3 Qh5 17.Nf6+ gxf6 18.exf6 Rg8 19.Rad1 Qxf3 20.Rxe7+ Nxe7 21.Qxd7+ Kxd7 22.Bf5+ Ke8 23.Bd7+ Kf8 24.Bxe7#",
    moments: [
      {
        ply: 36,
        title: "The quiet move in the storm",
        note: "19.Rad1!! is the move that turns a wild attack into a forced win. The rook joins the d-file while Black's queen is busy on f3. Quiet moves are the scariest kind.",
        quiz: {
          prompt: "White to move. Which move keeps the attack forcing?",
          options: [
            {
              san: "Rad1",
              correct: true,
              why: "Rad1!! brings the last piece into the attack. The rook on d1 supports the d-file invasion and makes Rxe7+ work. Every white piece is now involved.",
            },
            {
              san: "Rxe7+",
              correct: false,
              why: "The rook on e1 can take on e7, but Black recaptures and White has spent the attack's fuel early. The d1 rook has to join first.",
            },
            {
              san: "Qxf3",
              correct: false,
              why: "White's queen is on b3, not in range of f3. Even if it were, trading queens would let Black's king breathe.",
            },
          ],
        },
      },
      {
        ply: 40,
        title: "The queen goes too",
        note: "21.Qxd7+!! begins the final sacrifice. Black's king is dragged out of its castle and into a crossfire of bishops.",
      },
      {
        ply: 46,
        title: "A bishop from nowhere",
        note: "After both bishops check in sequence, 24.Bxe7# ends it. The black king is surrounded by its own pieces and the white bishop has the final word.",
      },
    ],
  },
  {
    id: "century",
    title: "The Game of the Century",
    players: "Donald Byrne vs. Bobby Fischer",
    year: "1956",
    event: "Rosenwald Memorial, New York",
    result: "0–1",
    blurb:
      "A 13-year-old Fischer gives up his queen on move 17 and gets a rook, two bishops, and a pawn — plus the rest of the board. The game is a lesson in what initiative is actually worth.",
    difficulty: "deep",
    accent: "#efc765",
    pgn:
      "1.Nf3 Nf6 2.c4 g6 3.Nc3 Bg7 4.d4 O-O 5.Bf4 d5 6.Qb3 dxc4 7.Qxc4 c6 8.e4 Nbd7 9.Rd1 Nb6 10.Qc5 Bg4 11.Bg5 Na4 12.Qa3 Nxc3 13.bxc3 Nxe4 14.Bxe7 Qb6 15.Bc4 Nxc3 16.Bc5 Rfe8+ 17.Kf1 Be6 18.Bxb6 Bxc4+ 19.Kg1 Ne2+ 20.Kf1 Nxd4+ 21.Kg1 Ne2+ 22.Kf1 Nc3+ 23.Kg1 axb6 24.Qb4 Ra4 25.Qxb6 Nxd1 26.h3 Rxa2 27.Kh2 Nxf2 28.Re1 Rxe1 29.Qd8+ Bf8 30.Nxe1 Bd5 31.Nf3 Ne4 32.Qb8 b5 33.h4 h5 34.Ne5 Kg7 35.Kg1 Bc5+ 36.Kf1 Ng3+ 37.Ke1 Bb4+ 38.Kd1 Bb3+ 39.Kc1 Ne2+ 40.Kb1 Nc3+ 41.Kc1 Rc2#",
    moments: [
      {
        ply: 33,
        title: "The queen sacrifice",
        note: "17...Be6!! leaves the black queen hanging on b6. White's bishop is on c5, one move away from taking it. Fischer is offering the most valuable piece on the board to keep the attack alive.",
        quiz: {
          prompt: "Black to move. Why would Fischer allow Bxb6?",
          options: [
            {
              san: "Be6",
              correct: true,
              why: "Because after 18.Bxb6 Bxc4+ every remaining black piece joins the attack. White's king is stuck in the middle and Black gets a rook, two bishops, and a pawn for the queen — plus the initiative.",
            },
            {
              san: "Qxb2",
              correct: false,
              why: "The queen on b6 is attacked by the c5 bishop. Grabbing another pawn ignores the problem. 18.Bxb6 wins the queen.",
            },
            {
              san: "Nxd1",
              correct: false,
              why: "The knight is on c3, not near d1. Black needs to make White's king the target, not chase material.",
            },
          ],
        },
      },
      {
        ply: 35,
        title: "The windmill begins",
        note: "After 18.Bxb6, Black's bishop on c4 delivers a discovered check. White's king is dragged around the board while Black collects material.",
        quiz: {
          prompt: "Black to move. What kind of tactic is Bxc4+?",
          options: [
            {
              san: "Bxc4+",
              correct: true,
              why: "Bxc4+ is a discovered check: the bishop moves with check while the e8 rook's line opens up. Black gets material while White's king runs.",
            },
            {
              san: "Qxb2",
              correct: false,
              why: "The queen is already gone — White captured it on b6. The check is the only forcing move.",
            },
            {
              san: "Nxd1",
              correct: false,
              why: "The knight on c3 can reach d1, but it gives up the discovered check. Fischer chose the forcing line for a reason.",
            },
          ],
        },
      },
      {
        ply: 49,
        title: "A rook for a queen",
        note: "After 24...Ra4! and 25...Nxd1, Black has a rook, two bishops, and a pawn for the queen. More importantly, White's remaining rook is stuck and Black's pieces are everywhere. Material is tied; the position is not.",
      },
    ],
  },
];

export function vaultById(id: string): VaultGame | undefined {
  return VAULT_GAMES.find((game) => game.id === id);
}
