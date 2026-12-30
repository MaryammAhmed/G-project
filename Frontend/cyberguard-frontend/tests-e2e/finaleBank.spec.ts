import { expect, test } from "@playwright/test";
import {
  drawFinaleRound,
  FINALE_BANK,
  type FinaleQuestion,
} from "../lib/mission/finaleBank";
import { FINALE_ARABIC } from "../lib/mission/finaleBank.ar";

const arabicText = /[\u0600-\u06FF]/;

function assertRound(round: FinaleQuestion[], locale: "en" | "ar") {
  expect(round).toHaveLength(12);
  expect(new Set(round.map((question) => question.id)).size).toBe(12);
  for (const realm of [1, 2, 3, 4, 5] as const) {
    expect(round.filter((question) => question.realm === realm).length).toBeGreaterThanOrEqual(2);
  }

  for (const question of round) {
    const source = FINALE_BANK.find((item) => item.id === question.id);
    expect(source).toBeDefined();
    if (!source) throw new Error(`Unknown finale question ${question.id}`);
    expect(question.realm).toBe(source.realm);
    expect(question.choices[question.correct]).toBe(
      locale === "ar"
        ? FINALE_ARABIC[question.id].choices[0]
        : source.choices[source.correct],
    );
  }
}

test("the default finale draw preserves the English question bank", () => {
  const round = drawFinaleRound();
  assertRound(round, "en");

  for (const question of round) {
    const source = FINALE_BANK.find((item) => item.id === question.id)!;
    expect(question.prompt).toBe(source.prompt);
    expect(question.why).toBe(source.why);
    expect([...question.choices].sort()).toEqual([...source.choices].sort());
  }
});

test("every finale question has a complete Arabic overlay", () => {
  expect(Object.keys(FINALE_ARABIC).sort()).toEqual(
    FINALE_BANK.map((question) => question.id).sort(),
  );

  for (const question of FINALE_BANK) {
    const translation = FINALE_ARABIC[question.id];
    expect(translation.prompt).toMatch(arabicText);
    expect(translation.why).toMatch(arabicText);
    expect(translation.choices).toHaveLength(4);
    expect(new Set(translation.choices).size).toBe(4);
    for (const choice of translation.choices) {
      if (arabicText.test(choice)) continue;
      expect(choice).toMatch(/^[A-Za-z0-9._!-]+$/);
      expect(choice).toBe("biscuit2008");
    }
  }
});

test("Arabic answers remain correctly keyed after choice shuffling", () => {
  const sourceSnapshot = FINALE_BANK.map((question) => ({
    ...question,
    choices: [...question.choices],
  }));

  for (let attempt = 0; attempt < 30; attempt++) {
    const round = drawFinaleRound("ar");
    assertRound(round, "ar");
    for (const question of round) {
      expect(question.prompt).toMatch(arabicText);
      expect(question.why).toMatch(arabicText);
    }
  }

  expect(FINALE_BANK).toEqual(sourceSnapshot);
});
