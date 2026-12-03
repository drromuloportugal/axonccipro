import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cases, TrainingInput, trainingPrompt } from "./training";

const instructions =
  "Você é Daath, uma tutora de comunicação e organização de plantão no AXON. " +
  "Responda em português do Brasil, em até 100 palavras, com clareza. " +
  "Use somente o cenário inventado e o exemplo fornecidos. Não invente fatos nem sugira " +
  "diagnóstico, tratamento, dose ou decisão clínica. Aponte o que ainda precisa ser confirmado. " +
  "Se o pedido for SBAR, organize a resposta nas quatro partes.";

type ApiResponse = {
  status?: string;
  output?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
};

export const askDaath = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => TrainingInput.parse(input))
  .handler(async ({ data, context }) => {
    const fallback = { text: cases[data.caseId].replies[data.topicId], source: "demo" } as const;
    const key = process.env["DAATH_OPENAI_API_KEY"];
    const pilotUsers = (process.env["DAATH_PILOT_USER_IDS"] ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);
    if (!key || !pilotUsers.includes(context.userId)) return fallback;

    try {
      const res = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          model: process.env["DAATH_OPENAI_MODEL"] || "gpt-5.4-mini",
          instructions,
          input: JSON.stringify(trainingPrompt(data)),
          store: false,
          reasoning: { effort: "low" },
          max_output_tokens: 650,
        }),
      });
      if (!res.ok) return fallback;
      const response = (await res.json()) as ApiResponse;
      if (response.status !== "completed") return fallback;
      const answer = response.output
        ?.filter((item) => item.type === "message")
        .flatMap((item) => item.content ?? [])
        .filter((part) => part.type === "output_text" && typeof part.text === "string")
        .map((part) => part.text)
        .join("\n")
        .trim();
      return answer ? { text: answer, source: "openai" as const } : fallback;
    } catch {
      return fallback;
    }
  });
