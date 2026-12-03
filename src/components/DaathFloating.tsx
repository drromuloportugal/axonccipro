import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpen, LockKeyhole, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DaathCaseDiscussion } from "@/components/DaathCaseDiscussion";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { Patient } from "@/data/patients";
import { readRecordSection, recordSections, type RecordSection } from "@/lib/daath/record";

export function DaathFloating({ patient }: { patient?: Patient }) {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<RecordSection>();
  const items = patient && section ? readRecordSection(patient, section) : [];
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSection(undefined);
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Abrir Daath"
          title="Abrir Daath"
          className="no-print fixed left-6 top-[min(220px,calc(100dvh-80px))] z-40 flex size-14 flex-col items-center justify-center gap-0.5 rounded-full border border-primary/30 bg-primary text-primary-foreground shadow-lg transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary print:hidden"
        >
          <Sparkles className="size-5" aria-hidden="true" />
          <span className="text-[9px] font-semibold uppercase tracking-wide">Daath</span>
        </button>
      </DialogTrigger>
      <DialogContent className="no-print max-h-[85dvh] w-[calc(100%-1.25rem)] max-w-lg overflow-y-auto rounded-2xl p-4 sm:p-6 print:hidden">
        <DialogTitle className="flex items-center gap-2 pr-8">
          <Sparkles className="size-5 shrink-0 text-primary" aria-hidden="true" />
          Daath
        </DialogTitle>
        <DialogDescription>
          Consulta do prontuário no AXON. Somente leitura, sem enviar dados à IA.
        </DialogDescription>
        {patient ? (
          <section aria-label="Prontuário selecionado" className="min-w-0 space-y-3">
            <header className="rounded-xl border bg-muted/40 p-3">
              <p className="text-xs font-semibold text-muted-foreground">
                Paciente em foco no Passômetro
              </p>
              <p className="break-words text-sm font-semibold">
                {patient.bed ? "Leito " + patient.bed + " · " : ""}
                {patient.name || "Nome não informado"}
              </p>
            </header>
            <div className="flex flex-wrap gap-2" aria-label="Seções disponíveis">
              {recordSections.map(({ id, label }) => (
                <Button
                  key={id}
                  type="button"
                  size="sm"
                  aria-pressed={section === id}
                  variant={section === id ? "default" : "outline"}
                  onClick={() => setSection(id)}
                >
                  {label}
                </Button>
              ))}
            </div>
            {section && (
              <div className="space-y-2 text-sm" aria-live="polite">
                {items.length ? (
                  items.map(({ title, details }, index) => (
                    <article key={index} className="rounded-lg border p-3">
                      <h3 className="break-words font-semibold">{title}</h3>
                      {details.map((detail, i) => (
                        <p
                          key={i}
                          className="mt-1 whitespace-pre-line break-words text-muted-foreground"
                        >
                          {detail}
                        </p>
                      ))}
                    </article>
                  ))
                ) : (
                  <p className="text-muted-foreground">
                    Não há informações registradas nesta seção.
                  </p>
                )}
              </div>
            )}
          </section>
        ) : (
          <p role="status" className="rounded-lg border bg-muted/40 p-3 text-sm">
            Nenhum paciente em foco. Selecione um no Passômetro para consultar.
          </p>
        )}
        {patient && open && <DaathCaseDiscussion patient={patient} />}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <LockKeyhole className="size-3.5" aria-hidden="true" /> Sem alterações no prontuário
          </p>
          <Link
            to="/daath"
            onClick={() => {
              setOpen(false);
              setSection(undefined);
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <BookOpen className="size-4" aria-hidden="true" /> Treinamento com casos fictícios
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
