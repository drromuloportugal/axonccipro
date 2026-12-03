import { useState, type FormEvent } from "react";
import { ExternalLink, MessageCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Patient } from "@/data/patients";
import type { EngineIntent } from "@/lib/clinicalEngine";
import { discussCase, discussionActions, type DiscussionReply } from "@/lib/daath/discussion";

type Message = { question: string; answer: DiscussionReply };

export function DaathCaseDiscussion({ patient }: { patient: Patient }) {
  const [enabled, setEnabled] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [focus, setFocus] = useState<EngineIntent>();
  const [error, setError] = useState(false);

  function ask(raw: string) {
    const text = raw.trim().slice(0, 500);
    if (!enabled || !text) return;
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

  if (!enabled)
    return (
      <section className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <MessageCircle className="size-4 text-primary" aria-hidden="true" /> Discussão de caso
        </h3>
        <p className="text-xs text-muted-foreground">
          Use apenas para simulações. A Daath usa o motor clínico e a biblioteca do AXON neste
          navegador; não envia nem grava os dados.
        </p>
        <Button type="button" size="sm" onClick={() => setEnabled(true)}>
          Analisar este caso fictício
        </Button>
      </section>
    );

  return (
    <section
      aria-label="Discussão simulada"
      className="min-w-0 space-y-3 rounded-xl border border-primary/30 p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Discussão simulada com a Daath</h3>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            setEnabled(false);
            setMessages([]);
            setQuestion("");
            setFocus(undefined);
            setError(false);
          }}
        >
          Encerrar
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        O motor do AXON reconhece perguntas por tema. Os resultados são hipóteses e rascunhos de
        estudo, não ordens clínicas.
      </p>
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
      <div role="log" aria-label="Conversa simulada" className="space-y-3 overflow-y-auto">
        {messages.map(({ question: asked, answer }, i) => (
          <div key={i} className="min-w-0 space-y-2 text-sm">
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
