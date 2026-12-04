import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ExternalLink, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AxonPubMed } from "@/components/AxonPubMed";
import { AxonStudyAnswer } from "@/components/AxonStudyAnswer";
import { AxonFastHugReview } from "@/components/AxonFastHugReview";
import { AxonPatientVoice } from "@/components/AxonPatientVoice";
import type { Patient } from "@/data/patients";
import type { EngineIntent } from "@/lib/clinicalEngine";
import { discussCase, discussionActions, type DiscussionReply } from "@/lib/daath/discussion";

type Message = { question: string; answer: DiscussionReply };

export function DaathCaseDiscussion({
  patient,
  compact = false,
  fastHugRequest = 0,
}: {
  patient: Patient;
  compact?: boolean;
  fastHugRequest?: number;
}) {
  const analysis = useMemo(() => {
    try {
      return discussCase(patient, "Analise o caso").result;
    } catch {
      return undefined;
    }
  }, [patient]);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [focus, setFocus] = useState<EngineIntent>();
  const [error, setError] = useState(false);
  const [showFastHug, setShowFastHug] = useState(false);
  const reviewRef = useRef<HTMLDivElement>(null);
  const seenRequest = useRef(fastHugRequest);
  useEffect(() => {
    if (fastHugRequest !== seenRequest.current) {
      seenRequest.current = fastHugRequest;
      setShowFastHug(true);
    }
  }, [fastHugRequest]);
  useEffect(() => {
    if (showFastHug) reviewRef.current?.scrollIntoView({ block: "nearest" });
  }, [showFastHug]);

  function ask(raw: string) {
    const text = raw.trim().slice(0, 500);
    if (!text) return;
    if (/\b(fasthug|maidens)\b/i.test(text)) {
      setShowFastHug(true);
      reviewRef.current?.scrollIntoView({ block: "nearest" });
      setQuestion("");
      return;
    }
    setError(false);
    try {
      const { result, intent } = discussCase(patient, text, focus);
      setFocus(intent ?? focus);
      setMessages((previous) => [...previous.slice(-7), { question: text, answer: result }]);
      setQuestion("");
    } catch {
      setError(true);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    ask(question);
  }

  return (
    <section
      aria-label="Discussão simulada"
      className="min-w-0 space-y-3 rounded-xl border border-primary/30 p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Análise automática do paciente</h3>
        {messages.length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setMessages([]);
              setQuestion("");
              setFocus(undefined);
              setError(false);
            }}
          >
            Limpar conversa
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        O motor do AXON reconhece perguntas por tema. Os resultados são hipóteses e rascunhos de
        estudo, não ordens clínicas.
      </p>
      <AxonPatientVoice key={patient.id} patient={patient} />
      {compact && <AxonPubMed patient={patient} />}
      {analysis ? (
        <article
          aria-label="Resultado da análise automática"
          className="space-y-2 rounded-lg bg-muted/50 p-3 text-sm"
        >
          {analysis.sections.map(({ title, items }) => (
            <div key={title}>
              <p className="font-semibold">{title}</p>
              <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed">
                {(compact ? items.slice(0, 2) : items).map((item, index) => (
                  <li key={index} className="whitespace-pre-line break-words">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </article>
      ) : (
        <p role="status" className="rounded-lg border p-3 text-sm">
          Não foi possível gerar uma análise com os dados deste prontuário. O Axon não usou dados de
          outro leito.
        </p>
      )}
      {!compact && <AxonPubMed patient={patient} />}
      <div className="flex flex-wrap gap-1.5" aria-label="Perguntas rápidas">
        {discussionActions.map((action) => (
          <Button
            key={action}
            size="sm"
            type="button"
            variant="outline"
            onClick={() => ask(action)}
          >
            {action}
          </Button>
        ))}
      </div>
      {showFastHug && (
        <div ref={reviewRef}>
          <AxonFastHugReview patient={patient} />
        </div>
      )}
      <div role="log" aria-label="Conversa simulada" className="space-y-3 overflow-y-auto">
        {messages.map(({ question: asked, answer }, i) => (
          <div key={asked + ":" + i} className="min-w-0 space-y-2 text-sm">
            <p className="ml-auto w-fit max-w-full break-words rounded-lg bg-primary/10 px-3 py-2">
              {asked}
            </p>
            <article className="space-y-3 rounded-lg bg-muted/50 p-3">
              <h4 className="font-semibold">{answer.title}</h4>
              {answer.sections.map(({ title, items }) => (
                <div key={title}>
                  <p className="text-xs font-semibold">{title}</p>
                  <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed">
                    {items.map((item, idx) => (
                      <li className="whitespace-pre-line break-words" key={idx}>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {!!answer.references?.length && (
                <div>
                  <p className="mb-1 text-xs font-semibold">Referências da biblioteca do AXON</p>
                  <ul className="space-y-1.5 text-xs">
                    {answer.references.map((ref) => (
                      <li key={ref.code}>
                        <a
                          href={ref.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="break-words text-primary underline underline-offset-2"
                        >
                          {ref.society} · {ref.topic} ({ref.year})
                          <ExternalLink className="ml-1 inline size-3" aria-hidden="true" />
                        </a>
                        <span className="block text-muted-foreground">{ref.version}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
            <AxonStudyAnswer
              patient={patient}
              question={asked}
              signals={
                analysis?.sections.find(({ title }) => title.startsWith("Síndromes sinalizadas"))
                  ?.items ?? []
              }
            />
          </div>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          Não consegui analisar os dados registrados. Confira o prontuário fictício e tente outro
          foco.
        </p>
      )}
      <form onSubmit={submit} className="flex items-end gap-2">
        <label className="min-w-0 flex-1 space-y-1 text-xs font-medium">
          Pergunta sobre o caso
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={500}
            placeholder="Ex.: o que falta para avaliar a ventilação?"
            autoComplete="off"
            className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
          />
        </label>
        <Button type="submit" size="icon" aria-label="Enviar pergunta" disabled={!question.trim()}>
          <Send className="size-4" aria-hidden="true" />
        </Button>
      </form>
    </section>
  );
}
