import { describe, expect, it } from "vitest";
import { caseIds, cases, topicIds, topics, TrainingInput, trainingPrompt } from "./training";

describe("Daath: catálogo de simulação", () => {
  it.each(caseIds)("cobre as três perguntas de %s", (caseId) => {
    for (const topicId of topicIds) {
      const prompt = trainingPrompt({ caseId, topicId });
      expect(prompt).toEqual({
        scenario: cases[caseId].scenario,
        question: topics[topicId],
        example: cases[caseId].replies[topicId],
      });
      expect(prompt.example.length).toBeGreaterThan(30);
    }
  });

  it.each([
    { caseId: "not-fictional", topicId: "sbar" },
    { caseId: "handoff", topicId: "custom text" },
    { caseId: "handoff", topicId: "sbar", patient: { id: "any" } },
    { caseId: "handoff", topicId: "sbar", text: "user-supplied text" },
    { caseId: "handoff" },
  ])("rejeita conteúdo fora do catálogo: %j", (input) => {
    expect(TrainingInput.safeParse(input).success).toBe(false);
    expect(() => trainingPrompt(input)).toThrow();
  });
});
