"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { primaryButton } from "@/design/components/page";
import type { ClientQuestion } from "../domain/client-question";
import { dueCards } from "../domain/review";
import { PracticeSession } from "./practice-session";
import { todayLocal, useReviewDeck } from "./review-store";

/** F06: questions due today, most overdue first, frozen when the session starts. */
export function ReviewSession({
  pool,
  country,
}: {
  pool: readonly ClientQuestion[];
  country: string;
}) {
  const t = useTranslations("training");
  const deck = useReviewDeck(country);
  const [queue, setQueue] = useState<ClientQuestion[] | null>(null);

  if (queue) return <PracticeSession questions={queue} country={country} />;

  const byId = new Map(pool.map((q) => [q.id, q]));
  const due = dueCards(deck, todayLocal()).flatMap((id) => {
    const q = byId.get(id);
    return q ? [q] : [];
  });

  if (due.length === 0) {
    return (
      <p role="status" className="rounded-xl bg-surface p-6 text-lg">
        {t("reviewEmpty")}
      </p>
    );
  }
  return (
    <div>
      <p role="status" className="text-lg font-medium">
        {t("reviewDue", { count: due.length })}
      </p>
      <p className="mt-4">
        <button
          type="button"
          className={primaryButton}
          onClick={() => setQueue(due)}
        >
          {t("start")}
        </button>
      </p>
    </div>
  );
}
