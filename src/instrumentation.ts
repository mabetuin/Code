/**
 * Runs once when the Next.js server starts. The Node-only check lives in its
 * own module so that it is never bundled for another runtime.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation-node");
  }
}
