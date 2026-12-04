import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { compactVoiceInstruction, voiceContextSchema, voiceLabel } from "./voiceContext";

function isEnabled(userId: string) {
  const allowed = (process.env["AXON_REALTIME_USER_IDS"] ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  return (
    Boolean(process.env["AXON_OPENAI_REALTIME_API_KEY"]) &&
    (!allowed.length || allowed.includes(userId))
  );
}
const recentSessions = new Map<string, number[]>();

export const getAxonRealtimeAvailability = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) => ({ enabled: isEnabled(context.userId) }));

const input = z.strictObject({
  confirmedSimulation: z.literal(true),
  offer: z
    .string()
    .min(20)
    .max(12000)
    .refine((value) => value.startsWith("v=0") && value.includes("m=audio")),
  caseData: voiceContextSchema,
});

export const openAxonRealtimeCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(input)
  .handler(async ({ data, context }) => {
    if (!isEnabled(context.userId)) return { status: "not-configured" as const };
    const now = Date.now();
    // Short, per-instance guard; keep provider project spend limits independently.
    for (const [id, times] of recentSessions)
      if (times.every((time) => time < now - 600_000)) recentSessions.delete(id);
    const times = (recentSessions.get(context.userId) ?? []).filter(
      (time) => time >= now - 600_000,
    );
    if (times.length >= 8 || (recentSessions.size >= 1024 && !recentSessions.has(context.userId))) {
      return { status: "rate-limited" as const };
    }
    recentSessions.set(context.userId, [...times, now]);
    const { createHash } = await import("node:crypto");
    const safetyId = createHash("sha256")
      .update("axon-voice:" + context.userId)
      .digest("hex");
    const form = new FormData();
    form.set("sdp", data.offer);
    form.set(
      "session",
      JSON.stringify({
        type: "realtime",
        model: process.env["AXON_OPENAI_REALTIME_MODEL"] || "gpt-realtime-2.1",
        max_output_tokens: 850,
        instructions:
          compactVoiceInstruction +
          "\nContexto estruturado do caso fictício:\n" +
          JSON.stringify({
            ...data.caseData,
            sinais: data.caseData.sinais.map((id) => voiceLabel[id]),
          }),
        audio: {
          input: {
            turn_detection: { type: "server_vad", create_response: true, interrupt_response: true },
          },
          output: { voice: "marin" },
        },
      }),
    );
    try {
      const res = await fetch("https://api.openai.com/v1/realtime/calls", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + process.env["AXON_OPENAI_REALTIME_API_KEY"],
          "OpenAI-Safety-Identifier": safetyId,
        },
        body: form,
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) return { status: "unavailable" as const };
      const answer = await res.text();
      if (!answer.startsWith("v=0") || answer.length > 25000)
        return { status: "unavailable" as const };
      return { status: "ok" as const, answer };
    } catch {
      return { status: "unavailable" as const };
    }
  });
