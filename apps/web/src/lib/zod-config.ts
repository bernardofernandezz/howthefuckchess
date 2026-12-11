/**
 * zod compiles object parsers with `new Function` when it can, and probes for
 * it on load. Our Content-Security-Policy (rightly) forbids eval, so the probe
 * would report a violation on every visit. Must be the first import of the
 * app: zod reads this setting when a schema is created.
 */
import { config } from "zod";

config({ jitless: true });
