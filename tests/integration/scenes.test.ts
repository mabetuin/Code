import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, inject, it } from "vitest";
import { connect } from "@/db/client";
import { contentRuleRefs, rules } from "@/db/schema";
import {
  SCENE_BUDGET_BYTES,
  sceneManifestSchema,
} from "@/domains/simulation/domain/manifest";
import { listScenes } from "@/domains/simulation/infra/scenes-repository";

const { db, close } = connect(inject("testDatabaseUrl"), 1);
afterAll(() => close());

describe("demonstration scenes (F28)", () => {
  it("offers the four common scenes and each country's own", async () => {
    const fr = await listScenes(db, "fr", "fr", "development");
    const de = await listScenes(db, "de", "de", "development");
    const es = await listScenes(db, "es", "es", "development");
    expect(fr.map((s) => s.slug)).toHaveLength(6);
    expect(fr.filter((s) => s.countryCode === "fr").map((s) => s.slug)).toEqual(
      ["stop-sign", "motorway-rain"],
    );
    expect(de.filter((s) => s.countryCode === "de").map((s) => s.slug)).toEqual(
      ["right-before-left", "turn-right-cyclist"],
    );
    expect(es).toHaveLength(4);
    expect(de.find((s) => s.slug === "right-before-left")?.locale).toBe("de");
  });

  it("serves nothing unvalidated in production (rule 2)", async () => {
    expect(await listScenes(db, "fr", "fr", "production")).toEqual([]);
  });

  it("links a scene to the rules its texts cite, by identifier (rule 5)", async () => {
    const [scene] = (await listScenes(db, "fr", "fr", "development")).filter(
      (s) => s.slug === "motorway-rain",
    );
    expect(scene).toBeDefined();
    const refs = await db
      .select({ key: rules.key })
      .from(contentRuleRefs)
      .innerJoin(rules, eq(rules.id, contentRuleRefs.ruleId))
      .where(eq(contentRuleRefs.itemId, scene!.id));
    expect(refs.map((r) => r.key).sort()).toEqual([
      "speed.motorway.default",
      "speed.motorway.wet",
    ]);
    expect(JSON.stringify(scene!.body)).not.toMatch(/\b(110|130)\s?km/);
  });
});

describe("rendered scenes (F30, N13)", () => {
  const root = "public/scenes";
  const dirs = existsSync(root)
    ? readdirSync(root).flatMap((group) =>
        readdirSync(path.join(root, group)).map((slug) =>
          path.join(root, group, slug),
        ),
      )
    : [];

  it("exist for the eight scenes", () => {
    expect(dirs).toHaveLength(8);
  });

  for (const dir of dirs) {
    it(`${dir}: valid manifest, every file present, at most 8 MB`, async () => {
      const manifest = sceneManifestSchema.parse(
        JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf8")),
      );
      const scenes = await listScenes(
        db,
        manifest.country ?? "fr",
        "en",
        "development",
      );
      const scene = scenes.find(
        (s) => s.slug === manifest.slug && s.countryCode === manifest.country,
      );
      expect(scene).toBeDefined();
      expect(Object.keys(manifest.choices).sort()).toEqual(
        scene!.definition.choices.map((c) => c.id).sort(),
      );
      const files = [
        manifest.poster,
        manifest.approach.webm,
        manifest.approach.mp4,
        ...Object.values(manifest.choices).flatMap((c) => [
          c.consequence.webm,
          c.consequence.mp4,
          c.alt.webm,
          c.alt.mp4,
        ]),
      ];
      for (const f of files)
        expect(existsSync(path.join(dir, f)), f).toBe(true);
      const bytes = readdirSync(dir).reduce(
        (sum, f) => sum + statSync(path.join(dir, f)).size,
        0,
      );
      expect(bytes).toBeLessThanOrEqual(SCENE_BUDGET_BYTES);
    });
  }
});
