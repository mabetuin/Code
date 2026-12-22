"use client";

import { useEffect } from "react";
import { markSignedIn } from "./sync";

/** Aligns this browser's "signed in" flag with the server's answer. */
export function SignedInMarker({ signedIn }: { signedIn: boolean }) {
  useEffect(() => {
    const flagged =
      window.localStorage.getItem("code-route:account:v1") === "1";
    if (flagged !== signedIn) markSignedIn(signedIn);
  }, [signedIn]);
  return null;
}
