import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SCENE_BUDGET_BYTES } from "./manifest";

/** N13 checked on every commit: the scenes delivered in public/scenes, all files counted. */
const ROOT = join(process.cwd(), "public", "scenes");

function scenes(): { name: string; bytes: number }[] {
  return readdirSync(ROOT).flatMap((group) =>
    readdirSync(join(ROOT, group))
      .filter((slug) => statSync(join(ROOT, group, slug)).isDirectory())
      .map((slug) => ({
        name: `${group}/${slug}`,
        bytes: readdirSync(join(ROOT, group, slug)).reduce(
          (sum, file) => sum + statSync(join(ROOT, group, slug, file)).size,
          0,
        ),
      })),
  );
}

describe("scene weight (N13)", () => {
  it("finds the delivered scenes", () => {
    expect(scenes().length).toBeGreaterThanOrEqual(8);
  });

  it.each(scenes())("$name stays within 8 MB", ({ bytes }) => {
    expect(bytes).toBeLessThanOrEqual(SCENE_BUDGET_BYTES);
  });
});
