/** Where to go after signing in. Only same-site paths, so a link can't bounce people to another site. */
export function safeRedirect(target: unknown): { redirect?: string } {
  return typeof target === "string" &&
    target.startsWith("/") &&
    !target.startsWith("//") &&
    !target.startsWith("/\\")
    ? { redirect: target }
    : {};
}
