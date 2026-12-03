import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowLeft, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { askDaath } from "@/lib/daath/chat.functions";
import { caseIds, cases, topicIds, topics, type CaseId, type TopicId } from "@/lib/daath/training";

export const Route = createFileRoute("/daath")({
  ssr: false,
  head: () => ({ meta: [{ title: "Daath | AXON" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  component: DaathTraining,
});

type Reply = { text: string; source: "demo" | "openai" };
type Turn = { topic: TopicId; reply?: Reply };

function DaathTraining() {
  const run = useServerFn(askDaath);
  const [selected, setSelected] = useState<CaseId>("handoff");
  const [turns, setTurns] = useState<Turn[]>([]);
  const pending = turns.some((turn) => !turn.reply);
  const active = cases[selected];

  async function ask(topic: TopicId) {
    if (pending || turns.some((turn) => turn.topic === topic)) return;
    setTurns((previous) => [...previous, { topic }]);
    let reply: Reply;
    try {
      reply = await run({ data: { caseId: selected, topicId: topic } });
    } catch {
      reply = { text: active.replies[topic], source: "demo" };
    }
    setTurns((previous) =>
      previous.map((turn) => (turn.topic === topic ? { topic, reply } : turn)),
    );
  }

  function choose(next: CaseId) {
    setSelected(next);
    setTurns([]);
  }

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-8 sm:py-10">
      <Link to="/" className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" /> Voltar ao AXON
      </Link>
      <header className="rounded-2xl border border-primary/25 bg-primary/5 p-5 sm:p-7">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
          <Sparkles className="size-4" aria-hidden="true" /> Treinamento AXON
        </p>
        <h1 className="mt-2 text-3xl font-bold">Daath</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Pratique passagem de plantão, revisão de pendências e comunicação em UTI.
        </p>
      </header>
      <div className="flex gap-2 rounded-xl border bg-card p-3 text-sm">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          Só simulações. Esta assistente não acessa prontuários, não recebe dados reais e não
          orienta condutas clínicas.
        </p>
      </div>
      <section className="space-y-3" aria-labelledby="daath-scenarios">
        <h2 id="daath-scenarios" className="font-semibold">
          Escolha um cenário fictício
        </h2>
        <div className="flex flex-wrap gap-2">
          {caseIds.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === selected}
              disabled={pending}
              className="rounded-lg border px-3 py-2 text-sm hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary/10 disabled:opacity-60"
              onClick={() => choose(id)}
            >
              {cases[id].title}
            </button>
          ))}
        </div>
      </section>
      <section
        className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6"
        aria-labelledby="daath-chat"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="daath-chat" className="font-semibold">
            Conversa com a Daath
          </h2>
          <button
            type="button"
            disabled={pending || !turns.length}
            onClick={() => setTurns([])}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:underline disabled:opacity-50"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" /> Recomeçar
          </button>
        </div>
        <p className="rounded-xl bg-muted p-3 text-sm">{active.scenario}</p>
        <div className="space-y-3" role="log" aria-label="Mensagens da Daath">
          {turns.map(({ topic, reply }) => (
            <div key={topic} className="space-y-2 text-sm">
              <p className="ml-auto w-fit max-w-[95%] rounded-xl bg-primary/10 px-3 py-2">
                {topics[topic]}
              </p>
              <div className="rounded-xl bg-muted p-3">
                {reply ? (
                  <>
                    <p className="mb-1 text-xs font-semibold text-muted-foreground">
                      Daath ·{" "}
                      {reply.source === "openai" ? "Resposta gerada por IA" : "Exemplo guiado"}
                    </p>
                    <p className="whitespace-pre-line break-words">{reply.text}</p>
                  </>
                ) : (
                  <p role="status">Preparando resposta…</p>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-3" aria-label="Perguntas disponíveis">
          {topicIds.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => void ask(topic)}
              disabled={pending || turns.some((turn) => turn.topic === topic)}
              className="rounded-lg border border-primary/30 px-3 py-2 text-left text-sm text-primary hover:bg-primary/10 disabled:opacity-50"
            >
              {topics[topic]}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Referência de comunicação:{" "}
          <a
            className="underline"
            href="https://www.ahrq.gov/teamstepps-program/curriculum/communication/tools/sbar.html"
          >
            SBAR (AHRQ TeamSTEPPS)
          </a>
          .
        </p>
      </section>
    </main>
  );
}
