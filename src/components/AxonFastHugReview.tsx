import { useMemo, useState } from "react";
import type { Patient } from "@/data/patients";
import { buildFastHugReview, fastHugLabels, fastHugSources } from "@/lib/daath/fasthugReview";

const badges = {
  documented: "bg-emerald-50 text-emerald-900",
  review: "bg-amber-50 text-amber-900",
  missing: "bg-slate-100 text-slate-800",
  priority: "bg-rose-50 text-rose-900",
};

export function AxonFastHugReview({ patient }: { patient: Patient }) {
  const [pendingOnly, setPendingOnly] = useState(false);
  const items = useMemo(() => {
    try {
      return buildFastHugReview(patient);
    } catch {
      return [];
    }
  }, [patient]);
  const shown = pendingOnly ? items.filter((item) => item.status !== "documented") : items;
  const priority = items.filter((item) => item.status === "priority").length;
  const pending = items.filter(
    (item) => item.status === "review" || item.status === "missing",
  ).length;
  return (
    <section
      aria-label="Revisão FASTHUG MAIDENS"
      className="space-y-3 rounded-xl border border-emerald-200 bg-white p-3 !text-slate-900"
    >
      <h4 className="text-base font-semibold">FASTHUG MAIDENS · revisão do leito</h4>
      <p className="text-xs text-slate-600">
        Checklist educacional para UTI adulta. “Há registro” não significa protocolo cumprido.
        Confirme horários, contraindicações e o protocolo local. Nada é salvo ou executado.
      </p>
      {!items.length ? (
        <p role="status" className="text-sm">
          Não consegui ler os dados para este checklist.
        </p>
      ) : (
        <>
          <p aria-live="polite" className="text-xs font-semibold">
            {items.length} itens · {priority} prioritário(s) · {pending} a conferir
          </p>
          <label className="flex min-h-8 items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={pendingOnly}
              onChange={(e) => setPendingOnly(e.target.checked)}
            />
            Mostrar só prioridades e itens a conferir
          </label>
          <ol className="space-y-2">
            {shown.map((item) => (
              <li
                key={item.id}
                className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
                data-checklist-item
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <h5 className="font-semibold">
                    {item.letter} · {item.title}
                  </h5>
                  <span className={"rounded px-1.5 py-0.5 font-semibold " + badges[item.status]}>
                    {fastHugLabels[item.status]}
                  </span>
                </div>
                <p>
                  <strong>No registro:</strong> {item.evidence}
                </p>
                <div>
                  <p className="font-semibold">Sugestões para revisão</p>
                  <ul className="list-disc space-y-1 pl-4">
                    {item.actions.map((action) => (
                      <li key={action}>{action}</li>
                    ))}
                  </ul>
                </div>
                <div className="flex flex-wrap gap-x-2 gap-y-1">
                  {item.sources.map((key) => (
                    <a
                      key={key}
                      href={fastHugSources[key].url}
                      className="font-medium text-blue-800 underline"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {fastHugSources[key].label}
                    </a>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          <p className="text-xs text-slate-600">
            Mnemônico de apoio à revisão, não um protocolo único.{" "}
            <a
              href={fastHugSources.original.url}
              className="text-blue-800 underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Ver a definição original
            </a>
            .
          </p>
        </>
      )}
    </section>
  );
}
