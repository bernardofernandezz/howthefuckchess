import type { Puzzle } from "./types";

export const PUZZLES: Puzzle[] = [
  {
    id: "guarded-queen",
    title: "The guarded queen",
    theme: "Counting",
    rating: 500,
    fen: "6k1/pp3ppp/4p3/3q4/8/2N5/PP3PPP/5RK1 w - - 0 1",
    solution: ["c3d5"],
    brief: "A knight, a queen, and a pawn standing guard. Do the math.",
    hint: "The queen on d5 is protected by the e6 pawn. Count what each side gets if the knight takes her anyway.",
    why: "Nxd5 wins a queen for a knight. Black can recapture with exd5, but three points for nine is the best deal in town. A guard only helps when the trade is fair.",
  },
  {
    id: "knock-on-h7",
    title: "Knock on h7",
    theme: "Mate in one",
    rating: 600,
    fen: "r1bq1rk1/pp3ppp/2n1p3/7Q/8/3B4/PPP2PPP/R4RK1 w - - 0 1",
    solution: ["h5h7"],
    brief: "Two white pieces aim at the same pawn. One of them can end the game right now.",
    hint: "The queen and the bishop both hit h7, and each protects the other there. Only one of them also covers h8, the king's way out.",
    why: "Qxh7# is mate. The bishop on d3 protects the queen, so the king can't take her. She covers h8 herself, and Black's own rook and pawns seal the rest. Bxh7+ wins too, but it lets the king step to h8 first. Mate now beats mate later.",
  },
  {
    id: "two-against-one",
    title: "Two against one",
    theme: "Back-rank",
    rating: 700,
    fen: "r2r2k1/pp3ppp/8/8/8/8/PP1R1PPP/3R2K1 w - - 0 1",
    solution: ["d2d8", "a8d8", "d1d8"],
    brief: "Black's own pawns are the lock. You brought two keys.",
    hint: "The square d8 is defended once. You can hit it twice.",
    why: "Rxd8+ Rxd8 Rxd8# wins the argument on d8. Black has one defender, White has two rooks on the file, and the f7, g7, and h7 pawns leave the king nowhere to go.",
  },
  {
    id: "promotion-bonus",
    title: "Promotion with a bonus",
    theme: "Promotion",
    rating: 720,
    fen: "r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1",
    solution: ["b7a8q"],
    brief: "The pawn on the seventh is dangerous. The rook on a8 is a gift.",
    hint: "Capture the rook on a8 and promote. Which piece do you want?",
    why: "bxa8=Q+ wins the rook, turns a one-point pawn into a nine-point queen, and checks the king. Promoting to a rook would win too, only slower. Promotion is the only rule where a piece changes species.",
  },
  {
    id: "ladder",
    title: "The ladder",
    theme: "Rook mate",
    rating: 800,
    fen: "4k3/R7/8/8/8/8/8/1R4K1 w - - 0 1",
    solution: ["b1b8"],
    brief: "One rook cuts off the seventh rank. The other wants the eighth.",
    hint: "Check on the back rank with the b1 rook. The a7 rook covers the escape.",
    why: "Rb8# is a ladder mate. The a7 rook strips the king of the seventh rank; the b8 rook closes the eighth. Two rooks can mate a lone king without the king's help.",
  },
  {
    id: "pin-and-poke",
    title: "Pin and poke",
    theme: "Pin",
    rating: 850,
    fen: "r3k3/pp3ppp/3p4/4n3/8/1B6/PP3PPP/4R1K1 w - - 0 1",
    solution: ["f2f4"],
    brief: "The knight on e5 cannot move. Teach it why that hurts.",
    hint: "The knight is pinned to the king but protected by a pawn. Don't take it yet: hit it with the cheapest piece you own.",
    why: "f4 wins the knight. The rook on e1 pins it to the king, so it can't step away, and the d6 pawn's protection means little when a pawn does the capturing. Any slower move lets the king step off the e-file and the chance is gone.",
  },
  {
    id: "corner-fork",
    title: "The royal fork",
    theme: "Fork",
    rating: 900,
    fen: "5rk1/pp3ppp/2q5/3N4/8/8/PP3PPP/3R1RK1 w - - 0 1",
    solution: ["d5e7", "g8h8", "e7c6"],
    brief: "One knight, two targets. The king has to move first.",
    hint: "Look for a knight check that also attacks the queen on c6. Once the king has moved, she is yours.",
    why: "Ne7+ checks the king and attacks the queen. The king has one square, h8, and then Nxc6 collects the queen. Black takes the knight back, but a queen for a knight is a fine trade. That's the fork: force one response, take the other target.",
  },
  {
    id: "long-skewer",
    title: "The skewer",
    theme: "Skewer",
    rating: 1000,
    fen: "q7/5ppp/8/3k4/8/6P1/P4P1P/5BK1 w - - 0 1",
    solution: ["f1g2", "d5d4", "g2a8"],
    brief: "The king is standing in front of his queen. That's the wrong order — for Black.",
    hint: "Look at the long diagonal from h1 to a8. Who is on it, and who could join?",
    why: "Bg2+ skewers the king and the queen on the long diagonal. Wherever the king goes, Bxa8 collects the queen. A skewer is a pin in reverse: the more valuable piece stands in front, has to move, and exposes the one behind.",
  },
  {
    id: "french-uncovered",
    title: "Uncovered",
    theme: "Discovered attack",
    rating: 1080,
    fen: "r1b1kbnr/pp3ppp/4p3/3pP3/3q4/3B4/PP3PPP/RNBQK2R w KQkq - 0 9",
    solution: ["d3b5", "c8d7", "b5d7", "e8d7", "d1d4"],
    alternates: [["d3b5", "c8d7", "d1d4"]],
    brief: "Two queens on one file, one bishop in between. Move the bishop — loudly.",
    hint: "The queens face each other on the d-file once your bishop steps aside. Make it step with check, trade off whatever blocks the check, then collect the queen.",
    why: "Bb5+ checks the king and uncovers your queen's attack on d4. Black must answer the check, so the queen falls. After Bd7, the cleanest order is Bxd7+ first, then Qxd4; taking the queen at once also wins, but costs you the bishop. It is a classic trap in the Advance French.",
  },
  {
    id: "smothered",
    title: "Smothered",
    theme: "Smothered mate",
    rating: 1150,
    fen: "6rk/6pp/6QN/8/8/8/8/6K1 w - - 0 1",
    solution: ["h6f7"],
    brief: "The king's friends are the problem. Use them.",
    hint: "The knight on h6 can deliver check on f7. Look at where the king can actually go.",
    why: "Nf7# is a smothered mate. The rook on g8 and pawns on g7/h7 block every square. A knight can mate a king surrounded by its own army.",
  },
  {
    id: "anastasia",
    title: "Anastasia's net",
    theme: "Mating net",
    rating: 1200,
    fen: "8/4N1pk/8/6K1/8/8/8/R7 w - - 0 1",
    solution: ["a1h1"],
    brief: "The knight guards the exits. The rook arrives last.",
    hint: "The rook belongs on the h-file. The king is on h7.",
    why: "Rh1# is Anastasia's mate. The knight on e7 controls g8 and g6; the white king covers h6 and g6; the rook owns the h-file. Every escape is accounted for.",
  },
  {
    id: "legal-mate",
    title: "The Légal trap",
    theme: "Trap",
    rating: 1250,
    fen: "rn1qkbnr/ppp2p1p/3p2p1/4N3/2B1P3/2N5/PPPP1PPP/R1BbK2R w KQkq - 0 6",
    solution: ["c4f7", "e8e7", "c3d5"],
    brief: "Black's bishop just took your queen on d1. Good. It was bait.",
    hint: "Forget the queen. Your bishop has a check on f7, and both knights are ready to help.",
    why: "Bxf7+ leaves Black one legal move, Ke7, and Nd5# is mate. A bishop and two knights cover every open square while the queen watches from the box of captured pieces. The trick is named after Légal, the French master who taught Philidor.",
  },
  {
    id: "opera-finish",
    title: "The opera house finish",
    theme: "Deflection",
    rating: 1300,
    fen: "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16",
    solution: ["b3b8", "d7b8", "d1d8"],
    brief: "Morphy, Paris, 1858. The queen is bait. The rook is the punchline.",
    hint: "Offer the queen on b8. When the knight takes, the d-file belongs to your rook.",
    why: "Qb8+! deflects the knight from d7. After Nxb8, Rd8# is mate, with the g5 bishop guarding both d8 and e7. Morphy played this at the opera, against a duke and a count, during the show.",
  },
];

/** Every accepted line of a puzzle: the main solution first, then the alternates. */
export function puzzleLines(puzzle: Puzzle): string[][] {
  return [puzzle.solution, ...(puzzle.alternates ?? [])];
}

/** The lines that start with the moves played so far and still have a move to make. */
export function openLines(puzzle: Puzzle, played: string[]): string[][] {
  return puzzleLines(puzzle).filter(
    (line) => line.length > played.length && played.every((move, index) => line[index] === move),
  );
}

/**
 * Judge the solver's next move (UCI, promotion letter included) after the moves in `played`.
 * Returns null when no line contains it, otherwise the opponent's scripted reply, or no reply when the puzzle is solved.
 */
export function answerPuzzle(
  puzzle: Puzzle,
  played: string[],
  move: string,
): { reply?: string } | null {
  const line = openLines(puzzle, played).find((candidate) => candidate[played.length] === move);
  return line ? { reply: line[played.length + 1] } : null;
}

export function dailyPuzzle(date = new Date()): Puzzle {
  const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return PUZZLES[hash % PUZZLES.length];
}

export function puzzleById(id: string): Puzzle | undefined {
  return PUZZLES.find((puzzle) => puzzle.id === id);
}

export function puzzlesByTheme(): Map<string, Puzzle[]> {
  const groups = new Map<string, Puzzle[]>();
  for (const puzzle of PUZZLES) {
    const list = groups.get(puzzle.theme) ?? [];
    list.push(puzzle);
    groups.set(puzzle.theme, list);
  }
  return groups;
}
