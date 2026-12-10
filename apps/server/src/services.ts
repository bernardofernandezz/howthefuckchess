import { createAuth } from "@howthefuckchess/auth";
import { createDb } from "@howthefuckchess/db";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
