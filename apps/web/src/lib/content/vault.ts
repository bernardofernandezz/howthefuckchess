import type { VaultGame } from "./types";

export const VAULT_GAMES: VaultGame[] = [
  {
    id: "opera",
    title: "The Opera Game",
    players: "Paul Morphy vs. Duke Karl / Count Isouard",
    year: "1858",
    event: "Italian Opera, Paris",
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
        note: "Black played 9...b5 to chase the bishop. Morphy took the pawn with his knight instead, and 11.Bxb5+ comes next: two pawns, a check, and a black king that never leaves the center. Material is not the scoreboard yet; time is.",
      },
      {
        ply: 30,
        title: "The queen is bait",
        note: "Black has survived the first wave and is even a piece up. But the king is still on e8, the bishop on g5 covers d8, and a single knight on d7 blocks the d-file.",
        quiz: {
          prompt: "White to move. How does Morphy force mate in two?",
          options: [
            {
              san: "Rxd7",
              correct: false,
              why: "The rook takes the blocker, but 16...Kxd7 takes the rook. White still has queen checks, yet with best play they only lead to a draw.",
            },
            {
              san: "Qb8+",
              correct: true,
              why: "Qb8+!! drags the knight off d7, because 16...Nxb8 is Black's only legal move. The d-file is open, and 17.Rd8# is mate. The queen was never the point.",
            },
            {
              san: "Qxe6+",
              correct: false,
              why: "That only trades queens: 16...fxe6, and White is left a piece down for two pawns with no attack. Morphy wants the king, not a swap.",
            },
          ],
        },
      },
      {
        ply: 32,
        title: "The d-file opens",
        note: "The knight had to take the queen, and nothing blocks the d-file anymore. 17.Rd8# follows, with the bishop on g5 protecting the rook: the quietest, loudest mate in chess.",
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
        ply: 36,
        title: "The bishop walks into the fire",
        note: "With both rooks under attack, Anderssen played 18.Bd6!?, covering e7 and f8 and leaving the rooks to their fate. Calmer moves such as 18.Re1 or 18.d4 were stronger, but nobody would remember them. Kieseritzky took the one on g1 (taking on a1 with check first was the tougher defense). The other rook is still hanging, and so far Black's queen guards g7 along the long diagonal.",
        quiz: {
          prompt: "White to move. How does Anderssen keep the attack rolling?",
          options: [
            {
              san: "Nxg7+",
              correct: false,
              why: "Right idea, one move too soon. The queen on b2 still sees all the way to g7, so 19...Qxg7 simply takes the knight.",
            },
            {
              san: "Nc7+",
              correct: false,
              why: "It forks the king and the a8 rook, but 19...Kd8 steps aside, and the knight has left the square that made the attack work. White's winning position shrinks to roughly even.",
            },
            {
              san: "e5",
              correct: true,
              why: "19.e5! slams the long diagonal shut, so the queen no longer guards g7. The threat is 20.Nxg7+ Kd8 21.Bc7#. The other rook falls on a1 with check, and Anderssen lets it go.",
            },
          ],
        },
      },
      {
        ply: 40,
        title: "A queen for a diagonal",
        note: "Black is two rooks and a bishop up, and 20...Na6 has just covered c7. But White's bishop, knights, and queen are all within reach of the king, and most of Black's army is still at home.",
        quiz: {
          prompt: "White to move. Which move begins the forced mate?",
          options: [
            {
              san: "Nxg7+",
              correct: true,
              why: "Nxg7+ leaves d8 as the king's only square and opens the f-file for the queen. Then 22.Qf6+! Nxf6 23.Be7# finishes it.",
            },
            {
              san: "Nc7+",
              correct: false,
              why: "21...Kd8 22.Nxa6 wins back a knight, but the attack goes with it. Black has time for 22...Bb6 and is winning with all that extra material.",
            },
            {
              san: "Nf6+",
              correct: false,
              why: "Wrong knight. After 21...gxf6 White has given up the piece that controls c7 and e7, there is no mate, and Black is winning.",
            },
          ],
        },
      },
      {
        ply: 44,
        title: "The bishop takes the last square",
        note: "22.Qf6+! pulled the knight off g8, where it was guarding e7. Now 23.Be7# is mate, with two knights and a bishop against almost an entire army. By Kieseritzky's own account he resigned after 20.Ke2, so this finish may never have been played on the board.",
      },
    ],
  },
  {
    id: "evergreen",
    title: "The Evergreen Game",
    players: "Adolf Anderssen vs. Jean Dufresne",
    year: "1852",
    event: "Casual game, probably Berlin",
    result: "1–0",
    blurb:
      "Anderssen's other immortal. A queen sacrifice, a quiet rook move that analysts have argued about ever since, and a final position where two bishops and a pawn do something that should be illegal to the black king.",
    difficulty: "classic",
    accent: "#91a988",
    pgn:
      "1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4 Bxb4 5.c3 Ba5 6.d4 exd4 7.O-O d3 8.Qb3 Qf6 9.e5 Qg6 10.Re1 Nge7 11.Ba3 b5 12.Qxb5 Rb8 13.Qa4 Bb6 14.Nbd2 Bb7 15.Ne4 Qf5 16.Bxd3 Qh5 17.Nf6+ gxf6 18.exf6 Rg8 19.Rad1 Qxf3 20.Rxe7+ Nxe7 21.Qxd7+ Kxd7 22.Bf5+ Ke8 23.Bd7+ Kf8 24.Bxe7#",
    moments: [
      {
        ply: 36,
        title: "The quiet move in the storm",
        note: "Anderssen has given up a knight to crack open the king's position, and his pawn on f6 is a bone in Black's throat. But Black has threats too: ...Qxf3 is coming, and the g8 rook pins the g2 pawn, so White could not recapture.",
        quiz: {
          prompt: "White to move. Which move did Anderssen choose?",
          options: [
            {
              san: "Rxe7+",
              correct: false,
              why: "The right blow at the wrong moment. After 19...Nxe7 White has nothing on the d-file to follow up with, and he is simply a rook down. The other rook has to join first.",
            },
            {
              san: "Rad1",
              correct: true,
              why: "19.Rad1! brings in the last piece and lets Black take the knight. After 19...Qxf3? 20.Rxe7+! White wins. Cooler defense, such as 19...Bd4, would have held the balance, so call it a brilliant trap, not a forced win. Quiet moves are the scariest kind.",
            },
            {
              san: "Bxe7",
              correct: false,
              why: "It wins a knight back, but 19...Qxf3 takes one too and threatens mate on g2. White has spent his attack and Black is winning.",
            },
          ],
        },
      },
      {
        ply: 40,
        title: "The queen goes too",
        note: "Black took the rook on e7, and that loses at once (20...Kd8 would have lasted longer). 21.Qxd7+!! Kxd7 drags the king into the open, where 22.Bf5+ is double check from the bishop and the d1 rook. It is mate in four.",
      },
      {
        ply: 46,
        title: "A bishop from nowhere",
        note: "The light-squared bishop gave the last two checks. Now its partner strikes from a3: 24.Bxe7#. The king is boxed in by his own rook and pawn, the bishop on d7 covers e8, and the f6 pawn protects e7 and covers g7.",
      },
    ],
  },
  {
    id: "century",
    title: "The Game of the Century",
    players: "Donald Byrne vs. Bobby Fischer",
    year: "1956",
    event: "Rosenwald Trophy, New York",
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
        note: "Byrne's bishop on c5 attacks the black queen, and his own queen attacks the knight on c3. The obvious job is to rescue the queen. Fischer, thirteen years old, sees something better.",
        quiz: {
          prompt: "Black to move. What does Fischer play?",
          options: [
            {
              san: "Qxc5",
              correct: false,
              why: "It looks like a way out, but after 18.Qxc5 Nxd1 Black has only a rook and a bishop for the queen, and the attack is over.",
            },
            {
              san: "Nxd1",
              correct: false,
              why: "A rook is not enough. After 18.Bxb6 axb6 19.Qb3 White threatens Bxf7+ and hits the stranded knight on d1, so the knight falls too.",
            },
            {
              san: "Be6",
              correct: true,
              why: "17...Be6!! leaves the queen hanging. After 18.Bxb6 Bxc4+ Black gets a rook, two bishops, and a pawn for her, plus the initiative. Taking the other way is worse: 18.Bxe6 Qb5+ leads to a smothered mate. Byrne's best was 18.Qxc3, and Black is still on top.",
            },
          ],
        },
      },
      {
        ply: 35,
        title: "The windmill begins",
        note: "Byrne has taken the queen, and now both the knight on c3 and the bishop on e6 are under attack. Fischer has no time for a slow move.",
        quiz: {
          prompt: "Black to move. How does Fischer start collecting?",
          options: [
            {
              san: "axb6",
              correct: false,
              why: "The natural recapture is too slow. 19.Qxc3 picks off the knight the whole attack depends on, and Black has nothing real to show for the queen.",
            },
            {
              san: "Bxc4+",
              correct: true,
              why: "18...Bxc4+ takes a bishop with check, and after 19.Kg1 Ne2+ the windmill turns. Each time the knight leaves e2 it uncovers another check from the bishop: ...Nxd4+ grabs a pawn, and ...Nc3+ comes back in time for ...axb6, hitting White's queen.",
            },
            {
              san: "Nxd1",
              correct: false,
              why: "It wins a rook but lets 19.Bxe6 remove the key bishop. Without that bishop there is no windmill, and Black never gets enough for the queen.",
            },
          ],
        },
      },
      {
        ply: 50,
        title: "More than enough for a queen",
        note: "After 24...Ra4! and 25...Nxd1, Black has a rook, two bishops, and a pawn for the queen. White's other rook is still shut in on h1, the a2 and f2 pawns are about to fall, and Black's pieces are everywhere. Byrne sportingly let the kid finish: mate came on move 41.",
      },
    ],
  },
];

export function vaultById(id: string): VaultGame | undefined {
  return VAULT_GAMES.find((game) => game.id === id);
}
