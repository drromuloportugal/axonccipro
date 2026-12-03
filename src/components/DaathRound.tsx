import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Patient } from "@/data/patients";
import { analyzeRound, getRoundPatients } from "@/lib/daath/round";

type Props = {
  patients: readonly Patient[];
  selected?: Patient;
  onSelect: (id: string) => void;
};

export function DaathRound({ patients, selected, onSelect }: Props) {
  const roster = useMemo(() => getRoundPatients(patients), [patients]);
  const [screen, setScreen] = useState(false);
  const [scannedAt, setScannedAt] = useState<Date>();
  const [reviewed, setReviewed] = useState<Set<string>>(() => new Set());
  const findings = useMemo(
    () =>
      new Map((scannedAt ? analyzeRound(roster, scannedAt) : []).map((item) => [item.id, item])),
    [roster, scannedAt],
  );

  const selectedIdx = roster.findIndex((p) => p.id === selected?.id);
  const count = roster.filter((p) => reviewed.has(p.id)).length;
  const pick = (id: string) => {
    onSelect(id);
    setScreen(false);
  };

  return (
    <section
      aria-label="Round da unidade"
      className="min-w-0 space-y-3 rounded-xl border bg-muted/20 p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <ClipboardList className="size-4 text-primary" aria-hidden="true" /> Round da unidade
        </h3>
        <span className="text-xs text-muted-foreground">
          {count} de {roster.length} revisados
        </span>
      </div>
      {!roster.length ? (
        <p className="text-xs text-muted-foreground">Nenhum paciente ativo carregado no AXON.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-expanded={screen}
              onClick={() => setScreen((visible) => !visible)}
            >
              {screen ? "Ocultar lista" : "Ver pacientes"} ({roster.length})
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setScannedAt(new Date());
                setScreen(true);
              }}
            >
              {scannedAt ? "Atualizar visão geral" : "Analisar todos"}
            </Button>
          </div>
          {screen && (
            <>
              <p className="text-xs text-muted-foreground">
                A lista inclui pacientes ativos, mesmo com filtros no Passômetro. Sinais do motor
                são para revisão, não substituem triagem.
              </p>
              <ol className="max-h-80 space-y-2 overflow-y-auto">
                {roster.map((p, i) => {
                  const item = findings.get(p.id);
                  return (
                    <li key={p.id} className="min-w-0 rounded-lg border bg-background p-2.5">
                      <button
                        type="button"
                        onClick={() => pick(p.id)}
                        aria-pressed={p.id === selected?.id}
                        className="flex w-full items-start justify-between gap-2 text-left text-sm hover:underline"
                      >
                        <span className="min-w-0 break-words font-semibold">
                          {p.bed ? "Leito " + p.bed : "Caso " + (i + 1)} ·{" "}
                          {p.name || "Nome não informado"}
                        </span>
                        {reviewed.has(p.id) && (
                          <span className="shrink-0 text-xs text-muted-foreground">Revisado</span>
                        )}
                      </button>
                      {item && (
                        <div className="mt-1 text-xs text-muted-foreground">
                          {item.unavailable ? (
                            <p>Não foi possível analisar este caso.</p>
                          ) : (
                            <>
                              <p>
                                {item.criticalCount} sinais críticos · {item.attentionCount} de
                                atenção · {item.missingCount} dados a conferir
                              </p>
                              {item.highlights.length > 0 && (
                                <p className="break-words">{item.highlights.join(" · ")}</p>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={selectedIdx <= 0}
              onClick={() => pick(roster[selectedIdx - 1].id)}
            >
              <ChevronLeft className="size-4" aria-hidden="true" /> Anterior
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={selectedIdx >= roster.length - 1}
              onClick={() => pick(roster[selectedIdx + 1].id)}
            >
              Próximo <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
            {selected && selectedIdx >= 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-pressed={reviewed.has(selected.id)}
                onClick={() =>
                  setReviewed((previous) => {
                    const next = new Set(previous);
                    if (next.has(selected.id)) next.delete(selected.id);
                    else next.add(selected.id);
                    return next;
                  })
                }
              >
                {reviewed.has(selected.id) ? "Desmarcar revisão" : "Marcar como revisado"}
              </Button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
