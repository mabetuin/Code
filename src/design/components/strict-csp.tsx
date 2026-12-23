"use client";

import { z } from "zod";

// The Content Security Policy forbids eval (D79). On its first parse, Zod 4
// tests `new Function` to compile schemas; the browser blocks it and reports
// a violation. Validation works the same without that compilation.
z.config({ jitless: true });

/** Rendered once by the root layout so the setting above runs in the browser. */
export function StrictCsp() {
  return null;
}
