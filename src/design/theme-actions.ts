"use server";

import { cookies } from "next/headers";
import { getEnv } from "@/env";
import { THEME_COOKIE, parseTheme } from "./theme";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Stores the visitor's theme choice. Functional cookie, no consent needed. */
export async function setTheme(formData: FormData): Promise<void> {
  const theme = parseTheme(formData.get("theme"));
  const store = await cookies();
  store.set(THEME_COOKIE, theme, {
    path: "/",
    maxAge: ONE_YEAR,
    sameSite: "lax",
    httpOnly: true,
    secure: getEnv().APP_URL.startsWith("https://"),
  });
}
