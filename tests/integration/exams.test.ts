import { afterAll, describe, expect, inject, it } from "vitest";
import { connect } from "@/db/client";
import { listQuestions } from "@/domains/contenus/infra/questions-repository";
import { toClientQuestions } from "@/domains/entrainement/domain/client-question";
import { assembleExam, seededRandom } from "@/domains/examens/domain/assembly";
import { loadExamFormat } from "@/domains/examens/infra/exam-formats-repository";
import { PILOT_COUNTRIES } from "@/domains/regles/domain/countries";
import { PILOT_TIME_ZONE, isoDateIn } from "@/domains/regles/domain/dates";
import { formatRuleValue } from "@/domains/regles/domain/values";
import { loadRulesInForce } from "@/domains/regles/infra/rules-repository";

const { db, close } = connect(inject("testDatabaseUrl"), 1);
afterAll(() => close());

const today = isoDateIn(PILOT_TIME_ZONE, new Date());
const words = {
  none: "none",
  prohibited: "prohibited",
  unknown: "to be confirmed",
};

describe("a demonstration mock exam can be drawn for every pilot country", () => {
  for (const country of PILOT_COUNTRIES) {
    it(`${country}: enough unambiguous questions, right types and points`, async () => {
      const format = await loadExamFormat(db, country, today, "preview");
      expect(format).not.toBeNull();
      const rules = new Map(
        (await loadRulesInForce(db, country, today, "preview")).map((r) => [
          r.key,
          r,
        ]),
      );
      const fill = (text: string) =>
        text.replace(/\{\{rule:([a-z0-9_.]+)\}\}/g, (_, key: string) => {
          const rule = rules.get(key);
          return rule
            ? formatRuleValue(rule.value, rule.unit, "en", words)
            : words.unknown;
        });
      const pool = toClientQuestions(
        await listQuestions(db, country, "en", "development"),
        fill,
      );

      // Every cited rule has a value in force: nothing shows "to be confirmed".
      expect(
        pool.filter((q) => JSON.stringify(q).includes(words.unknown)),
      ).toEqual([]);

      const f = format!.format;
      const ids = assembleExam(f, pool, seededRandom(2026));
      expect(ids).toHaveLength(f.questionCount);
      const chosen = pool.filter((q) => ids.includes(q.id));
      expect(chosen.every((q) => f.questionTypes.includes(q.type))).toBe(true);
      if (f.totalPoints) {
        expect(chosen.reduce((s, q) => s + q.weight, 0)).toBe(f.totalPoints);
      }
    });
  }

  it("shows no draft exam format in production mode", async () => {
    expect(await loadExamFormat(db, "fr", today, "production")).toBeNull();
  });
});
