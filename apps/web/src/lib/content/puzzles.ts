import type { Puzzle } from "./types";

export const PUZZLES: Puzzle[] = [
  {
    id: "free-queen",
    title: "The free queen",
    theme: "Counting",
    rating: 480,
    fen: "4k3/8/8/3q4/4B3/8/8/4K3 w - - 0 1",
    solution: ["e4d5"],
    brief: "A bishop, a queen, and a clean diagonal. Do the math.",
    hint: "Your bishop on e4 and the queen on d5 are on the same diagonal.",
    why: "Bxd5 wins a queen for nothing. The first tactic is often the simplest: take what is free.",
  },
  {
    id: "last-door",
    title: "The last door",
    theme: "Mate in one",
    rating: 600,
    fen: "6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1",
    solution: ["d1d8"],
    brief: "The king is behind three pawns. Close the fourth side.",
    hint: "The queen belongs on the back rank. d8 is the square.",
    why: "Qd8# covers the eighth rank. The black pawns block every escape. The queen doesn't need help, just geometry.",
  },
  {
    id: "back-rank",
    title: "Back-rank eviction",
    theme: "Back-rank",
    rating: 650,
    fen: "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
    solution: ["e1e8"],
    brief: "The own pawns are the lock. Bring the key.",
    hint: "The e-file is open all the way to e8.",
    why: "Re8# uses the eighth rank to cover every escape. Black's own f7, g7, and h7 pawns do the rest.",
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
    why: "bxa8=Q+ turns a one-point pawn into a nine-point queen and checks the king. Promotion is the only rule where a piece changes species.",
  },
  {
    id: "ladder",
    title: "The ladder",
    theme: "Rook mate",
    rating: 800,
    fen: "4k3/R7/8/8/8/8/8/1R4K1 w - - 0 1",
    solution: ["b1b8"],
    brief: "One rook cuts the seventh rank. The other owns the eighth.",
    hint: "Check on the back rank with the b1 rook. The a7 rook covers the escape.",
    why: "Rb8# is a ladder mate. The a7 rook strips the king of the seventh rank; the b8 rook closes the eighth. Two rooks can mate a lone king without the king's help.",
  },
  {
    id: "pin",
    title: "The pinned knight",
    theme: "Pin",
    rating: 850,
    fen: "4k3/5ppp/8/4n3/3P4/8/8/4R1K1 w - - 0 1",
    solution: ["d4e5"],
    brief: "The knight cannot move. Teach it why.",
    hint: "The pawn on d4 can take the knight on e5.",
    why: "dxe5 wins the knight. The rook on e1 pins it to the king; moving it would expose the king to check. A pinned piece is a target with no escape.",
  },
  {
    id: "fork",
    title: "The royal fork",
    theme: "Fork",
    rating: 900,
    fen: "3k4/2q5/8/8/3N4/8/8/4K3 w - - 0 1",
    solution: ["d4e6", "d8e8", "e6c7"],
    brief: "One knight, two targets. The king has to move first.",
    hint: "Find a knight square that checks d8 and attacks c7 at the same time.",
    why: "Ne6+ checks the king and attacks the queen. Black must move the king; Nxc7 collects the queen. That's the fork: force one response, take the other target.",
  },
  {
    id: "skewer",
    title: "The skewer",
    theme: "Skewer",
    rating: 1000,
    fen: "4q3/4kppp/8/8/8/8/8/R5K1 w - - 0 1",
    solution: ["a1e1", "e7d6", "e1e8"],
    brief: "The king is in front of the queen. That's the wrong order — for Black.",
    hint: "Re1+ puts the rook on the e-file. The king has to move off the line.",
    why: "Re1+ skewers the king in front of the queen. After the king moves, Rxe8 collects the queen. A skewer is a pin where the more valuable piece is behind.",
  },
  {
    id: "uncovered",
    title: "Uncovered",
    theme: "Discovered attack",
    rating: 1080,
    fen: "3qk3/8/8/4N3/8/8/8/4R1K1 w - - 0 1",
    solution: ["e5f7", "e8f8", "f7d8"],
    brief: "Move the knight. The rook was waiting behind it.",
    hint: "The knight on e5 blocks the rook's line to e8. Move it to f7, and the queen on d8 becomes a target.",
    why: "Nf7+ uncovers the rook's check and attacks the queen. The king steps aside; Nxd8 wins the queen. One move, two pieces doing damage.",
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
    id: "legal-trap",
    title: "The Légal trap",
    theme: "Trap",
    rating: 1250,
    fen: "rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5",
    solution: ["f3e5", "g4d1", "c4f7", "e8e7", "c3d5"],
    brief: "A queen sacrifice so old it has a nickname. It still works.",
    hint: "The knight on f3 can take e5, offering the queen. If Black takes it, the bishop on c4 has a check waiting.",
    why: "Nxe5! offers the queen. If Bxd1, Bxf7+ Ke7 Nd5# is mate. The trap works because Black's greed is natural and White's pieces are already aimed at the king.",
  },
  {
    id: "opera-finish",
    title: "The opera house finish",
    theme: "Deflection",
    rating: 1300,
    fen: "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16",
    solution: ["b3b8", "d7b8", "d1d8"],
    brief: "Morphy, Paris, 1858. The queen is bait. The rook is the punchline.",
    hint: "Offer the queen on b8. If the knight takes, the d-file belongs to your rook.",
    why: "Qb8+! deflects the knight from d7. After Nxb8, Rd8# is mate. Morphy played this at the opera and reportedly still had time to watch the show.",
  },
];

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
