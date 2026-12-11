// A small UCI driver for the Stockfish build shipped in the "stockfish" npm
// package. Each engine runs as a child Node process speaking UCI over stdio
// (that is how the package's own CLI runs it), and a pool fans positions out
// over several engines.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { createInterface } from "node:readline";

const require = createRequire(import.meta.url);

/** Absolute path of a stockfish.js flavour: full | single | lite | lite-single | asm. */
export function enginePath(flavor) {
  return require("stockfish").findEngine(flavor);
}

const MATE = 100_000;

/** A comparable number for a UCI score from the side to move's point of view. */
export function scoreValue(score) {
  if (!score) return Number.NaN;
  if (score.mate !== undefined) {
    if (score.mate > 0) return MATE - score.mate;
    return -MATE - score.mate; // mate -3 → -99997; mate 0 (already mated) → -100000
  }
  return score.cp;
}

/** Flip a score to the other side's point of view. */
export function negate(score) {
  if (!score) return score;
  if (score.mate !== undefined) return { mate: score.mate === 0 ? 0 : -score.mate };
  return { cp: -score.cp };
}

export function formatScore(score) {
  if (!score) return "?";
  if (score.mate !== undefined) return score.mate === 0 ? "#0" : `#${score.mate}`;
  const pawns = score.cp / 100;
  return `${pawns >= 0 ? "+" : ""}${pawns.toFixed(2)}`;
}

class UciEngine {
  constructor(path, { threads = 1, hash = 64, name = "engine" } = {}) {
    this.path = path;
    this.threads = threads;
    this.hash = hash;
    this.name = name;
    this.listeners = new Set();
    this.id = null;
  }

  async start() {
    this.child = spawn(process.execPath, [this.path], { stdio: ["pipe", "pipe", "pipe"] });
    this.child.on("error", (error) => this.fail(error));
    this.child.on("exit", (code, signal) => {
      if (!this.closing)
        this.fail(new Error(`${this.name} exited (code ${code}, signal ${signal})`));
    });
    // Writing to an engine that just died raises EPIPE here; "exit" reports the cause.
    this.child.stdin.on("error", () => {});
    this.stderr = "";
    this.child.stderr.on("data", (chunk) => {
      this.stderr = (this.stderr + chunk).slice(-4000);
    });
    createInterface({ input: this.child.stdout }).on("line", (line) => {
      for (const listener of this.listeners) listener(line);
    });
    this.send("uci");
    await this.waitFor((line) => {
      if (line.startsWith("id name ")) this.id = line.slice(8);
      return line === "uciok";
    });
    this.send(`setoption name Threads value ${this.threads}`);
    this.send(`setoption name Hash value ${this.hash}`);
    await this.ready();
  }

  fail(error) {
    this.failure = error;
    for (const listener of this.listeners) listener(null);
  }

  send(command) {
    this.child.stdin.write(`${command}\n`);
  }

  waitFor(predicate, onLine) {
    return new Promise((resolve, reject) => {
      if (this.failure) {
        reject(this.failure);
        return;
      }
      const listener = (line) => {
        if (line === null) {
          this.listeners.delete(listener);
          reject(new Error(`${this.failure.message}${this.stderr ? `\n${this.stderr}` : ""}`));
          return;
        }
        onLine?.(line);
        if (predicate(line)) {
          this.listeners.delete(listener);
          resolve(line);
        }
      };
      this.listeners.add(listener);
    });
  }

  async ready() {
    this.send("isready");
    await this.waitFor((line) => line === "readyok");
  }

  /**
   * Search one position. Returns { lines: [{ multipv, depth, score, pv }], bestmove }.
   * Scores are from the side to move's point of view. A fresh hash (ucinewgame)
   * makes single-threaded fixed-depth searches reproducible.
   */
  async analyse(fen, { depth, movetime, multipv = 1, searchmoves } = {}) {
    this.send("ucinewgame");
    this.send(`setoption name MultiPV value ${multipv}`);
    await this.ready();
    this.send(`position fen ${fen}`);
    const limits =
      [depth ? `depth ${depth}` : "", movetime ? `movetime ${movetime}` : ""]
        .filter(Boolean)
        .join(" ") || "depth 18";
    const moves = searchmoves?.length ? ` searchmoves ${searchmoves.join(" ")}` : "";
    const lines = new Map();
    this.send(`go ${limits}${moves}`);
    const bestmove = await this.waitFor(
      (line) => line.startsWith("bestmove"),
      (line) => {
        if (
          !line.startsWith("info ") ||
          !line.includes(" pv ") ||
          / (lowerbound|upperbound) /.test(line)
        )
          return;
        const read = (key) => {
          const match = new RegExp(` ${key} (-?\\d+)`).exec(line);
          return match ? Number(match[1]) : undefined;
        };
        const index = read("multipv") ?? 1;
        const cp = read("score cp");
        const mate = read("score mate");
        const pv = line
          .slice(line.indexOf(" pv ") + 4)
          .trim()
          .split(/\s+/);
        lines.set(index, {
          multipv: index,
          depth: read("depth"),
          score: mate !== undefined ? { mate } : { cp },
          pv,
        });
      },
    );
    const sorted = [...lines.values()].sort((a, b) => a.multipv - b.multipv);
    return { lines: sorted, bestmove: bestmove.split(/\s+/)[1] };
  }

  async quit() {
    this.closing = true;
    if (this.child.exitCode !== null || this.child.signalCode !== null) return;
    try {
      this.send("quit");
    } catch {
      // The process may already be gone.
    }
    await new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.child.kill("SIGKILL");
        resolve();
      }, 2000);
      this.child.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
}

/** A fixed set of engines with a FIFO queue; results are cached per (fen, settings). */
export class EnginePool {
  constructor({ flavor = "single", workers = 2, threads = 1, hash = 64 } = {}) {
    this.path = enginePath(flavor);
    this.size = workers;
    this.options = { threads, hash };
    this.engines = [];
    this.idle = [];
    this.queue = [];
    this.cache = new Map();
    this.searches = 0;
  }

  async start() {
    this.engines = await Promise.all(
      Array.from({ length: this.size }, (_, index) => this.spawn(`engine #${index + 1}`)),
    );
    this.idle = [...this.engines];
    this.id = this.engines[0]?.id;
  }

  async spawn(name) {
    const engine = new UciEngine(this.path, { ...this.options, name });
    await engine.start();
    return engine;
  }

  /** Put an engine back to work, replacing it first if its process died. */
  async release(engine) {
    if (!engine.failure) {
      this.idle.push(engine);
      this.pump();
      return;
    }
    this.engines = this.engines.filter((other) => other !== engine);
    try {
      const replacement = await this.spawn(engine.name);
      this.engines.push(replacement);
      this.idle.push(replacement);
    } catch (failure) {
      // Nothing left to serve the queue: fail the waiting jobs instead of hanging.
      if (!this.engines.length) for (const job of this.queue.splice(0)) job.reject(failure);
    }
    this.pump();
  }

  analyse(fen, settings) {
    const key = JSON.stringify([
      fen,
      settings.depth,
      settings.movetime,
      settings.multipv,
      settings.searchmoves ?? null,
    ]);
    if (!this.cache.has(key)) {
      const promise = new Promise((resolve, reject) => {
        this.queue.push({ fen, settings, resolve, reject });
        this.pump();
      });
      promise.catch(() => this.cache.delete(key));
      this.cache.set(key, promise);
    }
    return this.cache.get(key);
  }

  pump() {
    while (this.idle.length && this.queue.length) {
      const engine = this.idle.shift();
      const job = this.queue.shift();
      this.searches += 1;
      engine
        .analyse(job.fen, job.settings)
        .then(job.resolve, job.reject)
        .finally(() => this.release(engine));
    }
  }

  async stop() {
    await Promise.all(this.engines.map((engine) => engine.quit()));
  }
}
