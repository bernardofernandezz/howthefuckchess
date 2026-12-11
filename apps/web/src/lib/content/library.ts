import type { LearnerGoal, LearnerLevel } from "../progress";
import type { Skill } from "./types";

/**
 * The curated library: the best outside material for learning chess, plus the
 * roadmap that ties it to the in-app chapters. Everything here is hand-picked;
 * the `why` line is the curator's note, written for the reader, not the SEO.
 */

export type ResourceKind = "book" | "web" | "video" | "tool";
export type Level = "beginner" | "improver" | "advanced";

export interface Resource {
  id: string;
  kind: ResourceKind;
  title: string;
  author: string;
  year?: number;
  level: Level;
  topics: Skill[];
  why: string;
  url: string;
  free: boolean;
  /** One of the few things we would hand someone if they could only take one. */
  essential?: boolean;
}

export interface Excerpt {
  id: string;
  kind: "quote" | "idea";
  text: string;
  author: string;
  source?: string;
  topic: Skill;
}

export interface Stage {
  id: string;
  number: number;
  title: string;
  goal: string;
  level: Level;
  chapterIds: string[];
  resourceIds: string[];
  milestone: string;
}

export const KIND_LABELS: Record<ResourceKind, string> = {
  book: "Book",
  web: "Website",
  video: "Video",
  tool: "Tool",
};

export const LEVEL_LABELS: Record<Level, string> = {
  beginner: "Beginner",
  improver: "Improver",
  advanced: "Advanced",
};

// Book links point at a library search, not a store, so they never rot and never sell.
const findBook = (title: string, author: string) =>
  `https://openlibrary.org/search?q=${encodeURIComponent(`${title} ${author}`)}`;

const findVideo = (query: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

export const RESOURCES: Resource[] = [
  // ── Books ───────────────────────────────────────────────────────────────
  {
    id: "fischer-teaches",
    kind: "book",
    title: "Bobby Fischer Teaches Chess",
    author: "Bobby Fischer, Stuart Margulies, Donn Mosenfelder",
    year: 1966,
    level: "beginner",
    topics: ["vision", "tactics"],
    why: "A programmed course in mating attacks, heavy on the back rank: solve a position, turn the page, check your answer. Absurdly effective for training your eyes.",
    url: findBook("Bobby Fischer Teaches Chess", "Fischer"),
    free: false,
    essential: true,
  },
  {
    id: "steps-method",
    kind: "book",
    title: "The Steps Method",
    author: "Rob Brunia & Cor van Wijgerden",
    year: 1987,
    level: "beginner",
    topics: ["vision", "tactics", "endgame"],
    why: "The curriculum of Dutch chess clubs: six levels, each with a manual for the teacher and workbooks for you. The most rigorous beginner path in print.",
    url: "https://www.stappenmethode.nl/en/",
    free: false,
  },
  {
    id: "1001-beginners",
    kind: "book",
    title: "1001 Chess Exercises for Beginners",
    author: "Franco Masetti & Roberto Messa",
    year: 2012,
    level: "beginner",
    topics: ["tactics"],
    why: "Grouped by theme, gently graded. Do ten a day and forks and pins stop being surprises.",
    url: findBook("1001 Chess Exercises for Beginners", "Masetti"),
    free: false,
    essential: true,
  },
  {
    id: "logical-chess",
    kind: "book",
    title: "Logical Chess: Move by Move",
    author: "Irving Chernev",
    year: 1957,
    level: "beginner",
    topics: ["strategy", "openings"],
    why: "Thirty-three games where every single move is explained. The book that makes chess feel like it has reasons.",
    url: findBook("Logical Chess Move by Move", "Chernev"),
    free: false,
    essential: true,
  },
  {
    id: "winning-tactics",
    kind: "book",
    title: "Winning Chess Tactics",
    author: "Yasser Seirawan & Jeremy Silman",
    year: 1992,
    level: "beginner",
    topics: ["tactics"],
    why: "A warm, clear tour of the main tactical motifs with the reasoning spelled out. Great second book.",
    url: findBook("Winning Chess Tactics", "Seirawan"),
    free: false,
  },
  {
    id: "chess-fundamentals",
    kind: "book",
    title: "Chess Fundamentals",
    author: "José Raúl Capablanca",
    year: 1921,
    level: "improver",
    topics: ["endgame", "strategy"],
    why: "A world champion starts from simple mates and endings, then builds up to the opening. Short, clean, and in the public domain in the US.",
    url: "https://www.gutenberg.org/ebooks/33870",
    free: true,
    essential: true,
  },
  {
    id: "polgar-tactics",
    kind: "book",
    title: "Chess Tactics for Champions",
    author: "Susan Polgar & Paul Truong",
    year: 2006,
    level: "improver",
    topics: ["tactics", "calculation"],
    why: "The Polgar family training method, distilled. Hundreds of positions organized by idea.",
    url: findBook("Chess Tactics for Champions", "Polgar"),
    free: false,
  },
  {
    id: "woodpecker",
    kind: "book",
    title: "The Woodpecker Method",
    author: "Axel Smith & Hans Tikkanen",
    year: 2018,
    level: "advanced",
    topics: ["tactics", "calculation"],
    why: "Solve the same set of puzzles in faster and faster cycles until the patterns are reflexes. Brutal, and it works.",
    url: findBook("The Woodpecker Method", "Smith Tikkanen"),
    free: false,
  },
  {
    id: "amateurs-mind",
    kind: "book",
    title: "The Amateur's Mind (2nd edition)",
    author: "Jeremy Silman",
    year: 1999,
    level: "improver",
    topics: ["strategy"],
    why: "Silman records students thinking out loud, then shows exactly where the thinking went wrong. Uncomfortably relatable.",
    url: findBook("The Amateur's Mind", "Silman"),
    free: false,
    essential: true,
  },
  {
    id: "silman-endgame",
    kind: "book",
    title: "Silman's Complete Endgame Course",
    author: "Jeremy Silman",
    year: 2007,
    level: "improver",
    topics: ["endgame"],
    why: "Organized by rating, so you only learn the endings you need right now. The friendliest endgame book written.",
    url: findBook("Silman's Complete Endgame Course", "Silman"),
    free: false,
    essential: true,
  },
  {
    id: "simple-chess",
    kind: "book",
    title: "Simple Chess",
    author: "Michael Stean",
    year: 1978,
    level: "improver",
    topics: ["strategy"],
    why: "Outposts, weak pawns, open files: positional chess explained without mysticism, in one slim book.",
    url: findBook("Simple Chess", "Stean"),
    free: false,
  },
  {
    id: "understanding-chess",
    kind: "book",
    title: "Understanding Chess Move by Move",
    author: "John Nunn",
    year: 2001,
    level: "improver",
    topics: ["strategy", "calculation"],
    why: "Chernev's idea updated with modern games and a grandmaster's precision. The natural sequel to Logical Chess.",
    url: findBook("Understanding Chess Move by Move", "Nunn"),
    free: false,
  },
  {
    id: "heisman-guide",
    kind: "book",
    title: "A Guide to Chess Improvement",
    author: "Dan Heisman",
    year: 2010,
    level: "improver",
    topics: ["vision", "calculation"],
    why: "Why club players lose: safety checks, time use, and 'hope chess'. Practical, blunt, and full of habits you can adopt tonight.",
    url: findBook("A Guide to Chess Improvement", "Heisman"),
    free: false,
  },
  {
    id: "reassess",
    kind: "book",
    title: "How to Reassess Your Chess (4th edition)",
    author: "Jeremy Silman",
    year: 2010,
    level: "advanced",
    topics: ["strategy"],
    why: "The theory of imbalances: stop asking 'what's the best move' and start asking 'what's different about this position'.",
    url: findBook("How to Reassess Your Chess", "Silman"),
    free: false,
  },
  {
    id: "my-system",
    kind: "book",
    title: "My System",
    author: "Aron Nimzowitsch",
    year: 1925,
    level: "advanced",
    topics: ["strategy"],
    why: "Blockade, prophylaxis, overprotection. The book that gave positional chess its vocabulary. Read it slowly.",
    url: findBook("My System", "Nimzowitsch"),
    free: false,
    essential: true,
  },
  {
    id: "think-like-gm",
    kind: "book",
    title: "Think Like a Grandmaster",
    author: "Alexander Kotov",
    year: 1971,
    level: "advanced",
    topics: ["calculation"],
    why: "Candidate moves and the tree of analysis. The original manual on how to calculate without going in circles.",
    url: findBook("Think Like a Grandmaster", "Kotov"),
    free: false,
  },
  {
    id: "100-endgames",
    kind: "book",
    title: "100 Endgames You Must Know",
    author: "Jesús de la Villa",
    year: 2008,
    level: "advanced",
    topics: ["endgame"],
    why: "Exactly what the title says. Lucena, Philidor, Vancura: the positions every serious player owes it to themselves to know.",
    url: findBook("100 Endgames You Must Know", "de la Villa"),
    free: false,
  },
  {
    id: "dvoretsky-manual",
    kind: "book",
    title: "Dvoretsky's Endgame Manual",
    author: "Mark Dvoretsky",
    year: 2003,
    level: "advanced",
    topics: ["endgame", "calculation"],
    why: "The reference. Dense, demanding, and the deepest endgame book there is. Keep it for years.",
    url: findBook("Dvoretsky's Endgame Manual", "Dvoretsky"),
    free: false,
  },
  {
    id: "pawn-structure",
    kind: "book",
    title: "Pawn Structure Chess",
    author: "Andrew Soltis",
    year: 1976,
    level: "advanced",
    topics: ["strategy", "openings"],
    why: "Openings grouped by the pawn skeletons they produce. Learn the plan once, use it across ten openings.",
    url: findBook("Pawn Structure Chess", "Soltis"),
    free: false,
  },
  {
    id: "chess-structures",
    kind: "book",
    title: "Chess Structures: A Grandmaster Guide",
    author: "Mauricio Flores Rios",
    year: 2015,
    level: "advanced",
    topics: ["strategy"],
    why: "The modern take on structures, with model games for each one. The best bridge from openings to middlegame plans.",
    url: findBook("Chess Structures A Grandmaster Guide", "Flores Rios"),
    free: false,
  },
  {
    id: "art-of-attack",
    kind: "book",
    title: "The Art of Attack in Chess",
    author: "Vladimir Vuković",
    year: 1965,
    level: "advanced",
    topics: ["tactics", "strategy"],
    why: "When and how to go after the king: the classical bishop sacrifice, attacks on the castled position, and the logic behind them.",
    url: findBook("The Art of Attack in Chess", "Vukovic"),
    free: false,
  },
  {
    id: "zurich-1953",
    kind: "book",
    title: "Zurich International Chess Tournament 1953",
    author: "David Bronstein",
    year: 1956,
    level: "advanced",
    topics: ["strategy", "calculation"],
    why: "The greatest tournament book: every game annotated for ideas rather than variations. A masterclass in explaining chess.",
    url: findBook("Zurich International Chess Tournament 1953", "Bronstein"),
    free: false,
  },
  {
    id: "fischer-60",
    kind: "book",
    title: "My 60 Memorable Games",
    author: "Bobby Fischer",
    year: 1969,
    level: "advanced",
    topics: ["calculation", "openings"],
    why: "Honest, precise annotations by a player who hid nothing, including his losses.",
    url: findBook("My 60 Memorable Games", "Fischer"),
    free: false,
  },

  // ── Websites ────────────────────────────────────────────────────────────
  {
    id: "lichess-learn",
    kind: "web",
    title: "Lichess Learn",
    author: "Lichess",
    level: "beginner",
    topics: ["vision"],
    why: "Bite-size interactive lessons on how every piece moves. Free, no account, perfect for the very first hour.",
    url: "https://lichess.org/learn",
    free: true,
  },
  {
    id: "lichess-coordinates",
    kind: "web",
    title: "Coordinate Trainer",
    author: "Lichess",
    level: "beginner",
    topics: ["vision"],
    why: "Two minutes a day until you can name any square instantly. It makes every book and video easier to follow.",
    url: "https://lichess.org/training/coordinate",
    free: true,
  },
  {
    id: "lichess-practice",
    kind: "web",
    title: "Lichess Practice",
    author: "Lichess",
    level: "improver",
    topics: ["tactics", "endgame"],
    why: "Interactive drills for the basic mates (king and queen, king and rook), tactical motifs and key endgames. Underrated and completely free.",
    url: "https://lichess.org/practice",
    free: true,
    essential: true,
  },
  {
    id: "lichess-themes",
    kind: "web",
    title: "Puzzle Themes",
    author: "Lichess",
    level: "improver",
    topics: ["tactics"],
    why: "Millions of puzzles from real games, filterable by theme. Pick your weakest motif and grind it.",
    url: "https://lichess.org/training/themes",
    free: true,
    essential: true,
  },
  {
    id: "lichess-openings",
    kind: "web",
    title: "Opening Explorer",
    author: "Lichess",
    level: "improver",
    topics: ["openings"],
    why: "See what players at your level actually play in any opening, filtered by rating and time control, and how well it scores. Theory that comes from games, not lists.",
    url: "https://lichess.org/opening",
    free: true,
  },
  {
    id: "lichess-studies",
    kind: "web",
    title: "Lichess Studies",
    author: "Lichess community",
    level: "improver",
    topics: ["openings", "strategy", "endgame"],
    why: "Countless free interactive lessons written by players and coaches. Search any topic, or browse the most popular ones.",
    url: "https://lichess.org/study/all/popular",
    free: true,
  },
  {
    id: "chesstempo",
    kind: "web",
    title: "ChessTempo",
    author: "ChessTempo",
    level: "improver",
    topics: ["tactics", "endgame"],
    why: "Serious tactics and endgame training with spaced repetition and detailed stats on which themes you miss.",
    url: "https://chesstempo.com",
    free: true,
  },
  {
    id: "chessable",
    kind: "web",
    title: "Chessable",
    author: "Chessable",
    level: "improver",
    topics: ["openings", "tactics"],
    why: "Courses with spaced-repetition drilling. Many short free courses are excellent; start with those before buying.",
    url: "https://www.chessable.com",
    free: false,
  },
  {
    id: "chessgames",
    kind: "web",
    title: "Chessgames.com",
    author: "Chessgames.com",
    level: "advanced",
    topics: ["strategy", "openings"],
    why: "A huge database of master games with community commentary. Look up any player or opening and replay the classics.",
    url: "https://www.chessgames.com",
    free: true,
  },
  {
    id: "twic",
    kind: "web",
    title: "The Week in Chess",
    author: "Mark Crowther",
    level: "advanced",
    topics: ["openings"],
    why: "Tournament news every week since 1994, plus a free download of the latest master games. The serious player's newspaper.",
    url: "https://theweekinchess.com",
    free: true,
  },
  {
    id: "chess-se",
    kind: "web",
    title: "Chess Stack Exchange",
    author: "Community",
    level: "beginner",
    topics: ["strategy", "openings"],
    why: "Ask the question you're embarrassed to ask. Good answers, no flame wars.",
    url: "https://chess.stackexchange.com",
    free: true,
  },
  {
    id: "r-chessbeginners",
    kind: "web",
    title: "r/chessbeginners",
    author: "Reddit community",
    level: "beginner",
    topics: ["vision", "tactics"],
    why: "A friendly place to post a game and ask 'where did I lose this?'. Answers tend to come fast.",
    url: "https://www.reddit.com/r/chessbeginners/",
    free: true,
  },

  // ── Video ───────────────────────────────────────────────────────────────
  {
    id: "naroditsky-speedruns",
    kind: "video",
    title: "Speedrun series",
    author: "Daniel Naroditsky",
    level: "improver",
    topics: ["strategy", "calculation", "openings"],
    why: "The late grandmaster climbs the rating ladder from the bottom and explains his thinking as he goes. The best free coaching archive on the internet.",
    url: findVideo("Daniel Naroditsky speedrun"),
    free: true,
    essential: true,
  },
  {
    id: "bartholomew-fundamentals",
    kind: "video",
    title: "Chess Fundamentals",
    author: "John Bartholomew",
    level: "beginner",
    topics: ["strategy", "tactics"],
    why: "Calm, structured lessons on the ideas every beginner needs, then a 'Climbing the Rating Ladder' series to see them in games.",
    url: findVideo("John Bartholomew Chess Fundamentals"),
    free: true,
    essential: true,
  },
  {
    id: "gothamchess",
    kind: "video",
    title: "GothamChess",
    author: "Levy Rozman",
    level: "beginner",
    topics: ["openings", "tactics"],
    why: "High-energy and genuinely educational. His beginner guides and opening overviews are the easiest on-ramp there is.",
    url: "https://www.youtube.com/@GothamChess",
    free: true,
  },
  {
    id: "hanging-pawns",
    kind: "video",
    title: "Hanging Pawns",
    author: "Stjepan Tomić",
    level: "improver",
    topics: ["openings", "strategy"],
    why: "Openings taught through their plans and pawn structures, not move lists. Thorough without being dry.",
    url: "https://www.youtube.com/@HangingPawns",
    free: true,
  },
  {
    id: "agadmator",
    kind: "video",
    title: "agadmator's Chess Channel",
    author: "Antonio Radić",
    level: "beginner",
    topics: ["strategy", "tactics"],
    why: "Classic and modern games retold as stories. The pleasant way to absorb thousands of master ideas.",
    url: "https://www.youtube.com/@agadmator",
    free: true,
  },
  {
    id: "finegold-lectures",
    kind: "video",
    title: "Lectures",
    author: "Ben Finegold",
    level: "improver",
    topics: ["strategy", "endgame"],
    why: "Club lectures full of dry jokes and hard-won practical advice. 'Never play f6' will stay with you.",
    url: "https://www.youtube.com/@GMBenjaminFinegold",
    free: true,
  },
  {
    id: "stl-lectures",
    kind: "video",
    title: "Saint Louis Chess Club lectures",
    author: "Saint Louis Chess Club",
    level: "advanced",
    topics: ["strategy", "endgame", "openings"],
    why: "Grandmaster lectures for every level, from beginner endgames to elite game analysis. A free university.",
    url: "https://www.youtube.com/@STLChessClub",
    free: true,
  },

  // ── Tools ───────────────────────────────────────────────────────────────
  {
    id: "lichess-analysis",
    kind: "tool",
    title: "Analysis Board",
    author: "Lichess",
    level: "beginner",
    topics: ["calculation"],
    why: "Paste any game, get a free engine review. Use it after you've tried to find your mistakes yourself.",
    url: "https://lichess.org/analysis",
    free: true,
  },
  {
    id: "lichess-editor",
    kind: "tool",
    title: "Board Editor",
    author: "Lichess",
    level: "improver",
    topics: ["endgame", "calculation"],
    why: "Set up any position from a book and play it out against the engine. Turns reading into practice.",
    url: "https://lichess.org/editor",
    free: true,
  },
  {
    id: "stockfish",
    kind: "tool",
    title: "Stockfish",
    author: "The Stockfish developers",
    level: "advanced",
    topics: ["calculation"],
    why: "The strongest open-source chess engine, and the one behind most of the analysis you see online. A truth machine, best consulted after you've done your own thinking.",
    url: "https://stockfishchess.org",
    free: true,
  },
];

export const EXCERPTS: Excerpt[] = [
  {
    id: "look-for-better",
    kind: "quote",
    text: "When you see a good move, look for a better one.",
    author: "Old chess maxim",
    source: "Already in Damiano's manual, 1512",
    topic: "calculation",
  },
  {
    id: "tactics-strategy",
    kind: "quote",
    text: "Tactics is knowing what to do when there is something to do; strategy is knowing what to do when there is nothing to do.",
    author: "Chess proverb",
    source: "Often credited to Savielly Tartakower",
    topic: "strategy",
  },
  {
    id: "philidor-pawns",
    kind: "quote",
    text: "Pawns are the soul of chess.",
    author: "François-André Philidor",
    source: "L'analyze des échecs, 1749",
    topic: "strategy",
  },
  {
    id: "teichmann-tactics",
    kind: "quote",
    text: "Chess is 99 percent tactics.",
    author: "Richard Teichmann",
    source: "Attributed",
    topic: "tactics",
  },
  {
    id: "tarrasch-gods",
    kind: "quote",
    text: "Before the endgame, the gods have placed the middlegame.",
    author: "Siegbert Tarrasch",
    topic: "endgame",
  },
  {
    id: "nimzo-passed",
    kind: "quote",
    text: "The passed pawn is a criminal, who should be kept under lock and key.",
    author: "Aron Nimzowitsch",
    source: "My System",
    topic: "endgame",
  },
  {
    id: "tarrasch-rooks",
    kind: "quote",
    text: "The rooks belong behind passed pawns, behind their own in order to support their advance, behind the enemy's in order to impede their advance.",
    author: "Siegbert Tarrasch",
    source: "St. Petersburg 1914 tournament book",
    topic: "endgame",
  },
  {
    id: "capa-opening-time",
    kind: "quote",
    text: "In the opening, time is of great importance, and therefore the player should be extremely careful in his development and make sure that he posts his pieces in the right places.",
    author: "José Raúl Capablanca",
    source: "Chess Fundamentals",
    topic: "openings",
  },
  {
    id: "heisman-cct",
    kind: "idea",
    text: "Before every move, list every check, capture and threat, for both sides. A huge share of club games is decided by someone who skipped this.",
    author: "Dan Heisman",
    source: "A Guide to Chess Improvement",
    topic: "vision",
  },
  {
    id: "kotov-candidates",
    kind: "idea",
    text: "Name all your candidate moves first, then analyze each one once. Jumping back and forth between lines wastes time and breeds blunders.",
    author: "Alexander Kotov",
    source: "Think Like a Grandmaster",
    topic: "calculation",
  },
  {
    id: "silman-imbalances",
    kind: "idea",
    text: "When you don't know what to do, list the imbalances: bishops vs knights, pawn structure, space, development, files. Your plan is to make yours matter more than theirs.",
    author: "Jeremy Silman",
    source: "How to Reassess Your Chess",
    topic: "strategy",
  },
  {
    id: "nimzo-prophylaxis",
    kind: "idea",
    text: "Ask what your opponent wants to do, then stop it before they get the chance. Prevention is often stronger than any attack.",
    author: "Aron Nimzowitsch",
    source: "My System",
    topic: "strategy",
  },
  {
    id: "capa-endgame-first",
    kind: "idea",
    text: "Learn the simple endings first: they teach you what each piece is truly worth when the board is quiet.",
    author: "José Raúl Capablanca",
    source: "Chess Fundamentals",
    topic: "endgame",
  },
  {
    id: "chernev-development",
    kind: "idea",
    text: "Every opening move should do something: develop a piece, fight for the center, or get the king to safety. A move that does none of these is a gift to your opponent.",
    author: "Irving Chernev",
    source: "Logical Chess: Move by Move",
    topic: "openings",
  },
];

export const STAGES: Stage[] = [
  {
    id: "foundations",
    number: 1,
    title: "Foundations",
    goal: "Move every piece with confidence and deliver basic checkmates.",
    level: "beginner",
    chapterIds: ["zero"],
    resourceIds: ["lichess-learn", "lichess-coordinates", "fischer-teaches", "lichess-practice", "steps-method", "gothamchess"],
    milestone: "Mate with king and queen against a lone king, without help. Lichess Practice has the drill.",
  },
  {
    id: "principles",
    number: 2,
    title: "Principles",
    goal: "Understand why moves are good: center, development, king safety.",
    level: "beginner",
    chapterIds: ["point"],
    resourceIds: ["logical-chess", "bartholomew-fundamentals", "winning-tactics", "chess-se", "agadmator"],
    milestone: "Develop your minor pieces and castle in every game you play.",
  },
  {
    id: "tactics",
    number: 3,
    title: "Tactics",
    goal: "Stop hanging pieces and start taking the ones your opponent hangs.",
    level: "improver",
    chapterIds: ["tactics", "openings"],
    resourceIds: ["1001-beginners", "lichess-themes", "polgar-tactics", "heisman-guide", "lichess-practice", "chesstempo"],
    milestone: "Go five games in a row without leaving a piece en prise.",
  },
  {
    id: "plans",
    number: 4,
    title: "Plans & endgames",
    goal: "Know what to do when nothing is happening, and convert the endings you reach.",
    level: "improver",
    chapterIds: ["middle", "endgame"],
    resourceIds: ["amateurs-mind", "silman-endgame", "chess-fundamentals", "simple-chess", "hanging-pawns", "naroditsky-speedruns"],
    milestone: "Win a king-and-pawn ending you would have drawn last month.",
  },
  {
    id: "mastery",
    number: 5,
    title: "Mastery",
    goal: "Deep strategy, real calculation, and learning from the greatest games.",
    level: "advanced",
    chapterIds: ["master"],
    resourceIds: ["my-system", "reassess", "think-like-gm", "100-endgames", "chess-structures", "zurich-1953", "stl-lectures"],
    milestone: "Annotate one of your own games before checking it with an engine.",
  },
];

export function resourceById(id: string): Resource | undefined {
  return RESOURCES.find((resource) => resource.id === id);
}

/** Same excerpt for everyone on a given day, a different one tomorrow. */
export function excerptOfTheDay(date = new Date()): Excerpt {
  const day = Math.floor(date.getTime() / 86_400_000);
  return EXCERPTS[day % EXCERPTS.length];
}

// ── Personal plan ─────────────────────────────────────────────────────────

export type DailyMinutes = 10 | 20 | 40;
export type RoutineKind = "lesson" | "puzzle" | "game" | "reading" | "classic";

export interface RoutineBlock {
  kind: RoutineKind;
  minutes: number;
}

const STAGE_FOR_LEVEL: Record<LearnerLevel, Stage["id"]> = {
  curious: "foundations",
  rules: "principles",
  stuck: "tactics",
  club: "plans",
};

/** What a day looks like for each goal, most important first. Weights sum to 1. */
const GOAL_MIX: Record<LearnerGoal, [RoutineKind, number][]> = {
  understand: [["lesson", 0.5], ["reading", 0.3], ["puzzle", 0.2]],
  win: [["puzzle", 0.45], ["game", 0.35], ["lesson", 0.2]],
  create: [["classic", 0.4], ["lesson", 0.3], ["puzzle", 0.3]],
  curiosity: [["lesson", 0.35], ["puzzle", 0.35], ["classic", 0.3]],
};

export function stageForLevel(level: LearnerLevel): Stage {
  return STAGES.find((stage) => stage.id === STAGE_FOR_LEVEL[level]) ?? STAGES[0];
}

/**
 * Split the daily time budget into blocks of 5 minutes. Every block that fits
 * gets 5 minutes first, the rest is shared by weight, and rounding leftovers
 * go to the most important block.
 */
export function dailyRoutine(goal: LearnerGoal, minutes: DailyMinutes): RoutineBlock[] {
  const mix = GOAL_MIX[goal];
  const blocks = mix.slice(0, Math.floor(minutes / 5)).map(([kind]) => ({ kind, minutes: 5 }));
  const spare = minutes - blocks.length * 5;
  let given = 0;
  blocks.forEach((block, index) => {
    const extra = Math.floor((mix[index][1] * spare) / 5) * 5;
    block.minutes += extra;
    given += extra;
  });
  blocks[0].minutes += spare - given;
  return blocks;
}

export function planFor(level: LearnerLevel, goal: LearnerGoal, minutes: DailyMinutes) {
  const stage = stageForLevel(level);
  return {
    stage,
    routine: dailyRoutine(goal, minutes),
    picks: stage.resourceIds.map(resourceById).filter((item): item is Resource => Boolean(item)),
  };
}
