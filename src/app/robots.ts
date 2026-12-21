import type { MetadataRoute } from "next";
import { getEnv } from "@/env";

// Read at request time: the environment is not known when the image is built.
export const dynamic = "force-dynamic";

/** Demonstration and test environments must never be indexed. */
export default function robots(): MetadataRoute.Robots {
  if (getEnv().APP_ENV !== "production") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return { rules: { userAgent: "*", allow: "/" } };
}
