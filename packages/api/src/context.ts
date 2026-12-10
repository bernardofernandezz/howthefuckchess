import type { Session } from "@howthefuckchess/auth";
import type { Database } from "@howthefuckchess/db";

export type Context = {
  session: Session | null;
  db: Database;
};
