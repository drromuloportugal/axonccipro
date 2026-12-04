// Balão flutuante arrastável: aponta para uma informação do paciente e abre
// 4 raciocínios (2 sobre o caso, 2 acadêmicos) + opção de escrever, com chat flutuante.

import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  X,
  PenLine,
  Stethoscope,
  GripVertical,
  ClipboardCheck,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Loader2,
  Check,
  Maximize2,
  Minimize2,
  Eraser,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { DaathCaseDiscussion } from "@/components/DaathCaseDiscussion";
import { discussCase } from "@/lib/daath/discussion";
import type { Conduct, ConductSystem, Patient } from "@/data/patients";
import { buildPassometroContext } from "@/lib/deepAnalysis";
import {
  reviewFasthugMaidens,
  suggestInsightAngles,
  suggestRenalAntimicrobialAdjustment,
} from "@/lib/api/deep-analysis.functions";
import {
  creatinineClearance,
  pointedAntimicrobials,
  renalContextText,
  type CrClResult,
} from "@/lib/renalDosing";

import netoAvatar from "@/assets/neto-avatar.png";

type Angle = { kind: "case" | "topic"; label: string; question: string };
type Msg = { role: "user" | "assistant"; content: string };
type FhStatus = "ok" | "attention" | "alert" | "nodata";
type FhItem = {
  key: string;
  title: string;
  system: string;
  status: FhStatus;
  assessment: string;
  evidence: string;
  suggestions: string[];
};

const FH_STATUS: Record<FhStatus, { label: string; className: string }> = {
  ok: { label: "🟢 Adequado", className: "text-clinical-stable" },
  attention: { label: "🟡 A otimizar", className: "text-clinical-warning" },
  alert: { label: "🔴 Lacuna relevante", className: "text-clinical-critical" },
  nodata: { label: "⚪ Sem dado", className: "text-neto-muted" },
};

type RenalItem = {
  drug: string;
  current: string;
  adjustment: string;
  nephro: string;
  risk: "alto" | "moderado" | "baixo";
  evidence: string;
};

const RISK_META: Record<RenalItem["risk"], { label: string; className: string }> = {
  alto: { label: "🔴 Risco alto", className: "text-clinical-critical" },
  moderado: { label: "🟡 Risco moderado", className: "text-clinical-warning" },
  baixo: { label: "🟢 Risco baixo", className: "text-clinical-stable" },
};

interface Props {
  patients: Patient[];
  currentPatientId?: string;
  onPatientChange?: (patient: Patient) => void;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

type PanelLayout = { pos: { x: number; y: number }; expanded: boolean };
type ClearedPanel = { patientId?: string; layout: PanelLayout };

export function InfoInsightBubble(props: Props) {
  const [session, setSession] = useState(0);
  const [cleared, setCleared] = useState<ClearedPanel>();

  useEffect(() => {
    setCleared((current) => current?.patientId === props.currentPatientId ? current : undefined);
  }, [props.currentPatientId]);

  return <InfoInsightBubbleSession
    key={session}
    {...props}
    initialLayout={cleared?.layout}
    analysisCleared={cleared !== undefined && cleared.patientId === props.currentPatientId}
    onClear={(layout) => {
      setCleared({ patientId: props.currentPatientId, layout });
      setSession((n) => n + 1);
    }}
    onResume={() => setCleared(undefined)}
  />;
}

type SessionProps = Props & {
  initialLayout?: PanelLayout;
  analysisCleared: boolean;
  onClear: (layout: PanelLayout) => void;
  onResume: () => void;
};

function InfoInsightBubbleSession({
  patients, currentPatientId, onPatientChange, initialLayout, analysisCleared, onClear, onResume,
}: SessionProps) {
  const runAngles = useServerFn(suggestInsightAngles);
  const runFasthug = useServerFn(reviewFasthugMaidens);
  const runRenal = useServerFn(suggestRenalAntimicrobialAdjustment);

  const [pos, setPos] = useState(() => initialLayout?.pos ?? { x: 24, y: 28 });
  const [open, setOpen] = useState(() => Boolean(initialLayout));
  const [fastHugRequest, setFastHugRequest] = useState(0);
  const [atHome, setAtHome] = useState(() => !initialLayout);
  const [expanded, setExpanded] = useState(() => initialLayout?.expanded ?? false);
  const [info, setInfo] = useState("");
  const [patientId, setPatientId] = useState<string | undefined>(currentPatientId);
  const [angles, setAngles] = useState<Angle[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chat, setChat] = useState<Msg[]>([]);
  const asking = false;
  const [writing, setWriting] = useState(false);
  const [question, setQuestion] = useState("");
  const [fhItems, setFhItems] = useState<FhItem[]>([]);
  const [fhIndex, setFhIndex] = useState(0);
  const [fhLoading, setFhLoading] = useState(false);
  const [fhChecked, setFhChecked] = useState<Record<string, boolean>>({});
  const [fhAppliedIds, setFhAppliedIds] = useState<Record<string, boolean>>({});
  const [fhApplied, setFhApplied] = useState(0);
  const [crcl, setCrcl] = useState<CrClResult | null>(null);
  const [renalItems, setRenalItems] = useState<RenalItem[]>([]);
  const [renalSummary, setRenalSummary] = useState("");
  const [renalLoading, setRenalLoading] = useState(false);
  const [renalChecked, setRenalChecked] = useState<Record<string, boolean>>({});
  const [renalAppliedIds, setRenalAppliedIds] = useState<Record<string, boolean>>({});
  const [renalApplied, setRenalApplied] = useState(0);
  const [renalExpanded, setRenalExpanded] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ dx: number; dy: number; moved: boolean } | null>(null);
  const lastTapRef = useRef(0);

  const homePosition = () => {
    const anchor = document.getElementById("neto-home-anchor");
    if (!anchor) return null;
    const rect = anchor.getBoundingClientRect();
    return { x: rect.left + rect.width / 2 - 22, y: rect.top + rect.height / 2 - 22 };
  };

  const returnHome = () => {
    setOpen(false);
    setExpanded(false);
    setAtHome(true);
    const home = homePosition();
    if (home) setPos(home);
  };

  useEffect(() => {
    const placeAtHome = () => {
      const home = homePosition();
      if (home) setPos(home);
    };
    if (!initialLayout) placeAtHome();
    window.addEventListener("resize", placeAtHome);
    return () => window.removeEventListener("resize", placeAtHome);
  }, []);

  const patient =
    patients.find((p) => p.id === currentPatientId) ?? patients.find((p) => p.id === patientId);
  // The integrated research/chat always follows the patient's visible deck card.
  const focusedPatient = patients.find((p) => p.id === currentPatientId);


  useEffect(() => {
    if (!open) return;
    const fitPanel = () => {
      const width = expanded ? Math.min(720, window.innerWidth - 32) : Math.min(330, window.innerWidth * 0.92);
      const height = Math.min(window.innerHeight * 0.65, window.innerHeight - 140) + 76;
      setPos(({ x, y }) => ({
        x: clamp(x, 8, Math.max(8, window.innerWidth - width - 8)),
        y: clamp(y, 8, Math.max(8, window.innerHeight - height - 8)),
      }));
    };
    fitPanel();
    window.addEventListener("resize", fitPanel);
    return () => window.removeEventListener("resize", fitPanel);
  }, [open, expanded]);

  const toggleExpanded = () => {
    setExpanded((wasExpanded) => {
      const next = !wasExpanded;
      setPos((current) => ({
        x: clamp(current.x, 8, window.innerWidth - (next ? 720 : 330)),
        y: clamp(current.y, 8, window.innerHeight - 120),
      }));
      return next;
    });
  };

  const startDrag = (e: React.PointerEvent) => {
    dragRef.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y, moved: false };
    rootRef.current?.setPointerCapture?.(e.pointerId);
  };

  const onMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const nx = clamp(e.clientX - d.dx, 4, window.innerWidth - 60);
    const ny = clamp(e.clientY - d.dy, 4, window.innerHeight - 60);
    if (Math.abs(nx - pos.x) > 2 || Math.abs(ny - pos.y) > 2) {
      d.moved = true;
      setAtHome(false);
    }
    setPos({ x: nx, y: ny });
  };

  /** Lê o bloco sobre o qual o NETO foi solto. */
  const readPointedInfo = (point?: { x: number; y: number }) => {
    const el = rootRef.current;
    if (!el) return { text: "", pid: currentPatientId };
    const rect = el.getBoundingClientRect();
    const x = point?.x ?? clamp(rect.right + 12, 1, window.innerWidth - 2);
    const y = point?.y ?? clamp(rect.top + 22, 1, window.innerHeight - 2);
    el.style.visibility = "hidden";
    const target = document.elementFromPoint(x, y) as HTMLElement | null;
    el.style.visibility = "";
    if (!target) return { text: "", pid: currentPatientId };
    const host = target.closest("[data-patient-id]") as HTMLElement | null;
    let node: HTMLElement = target;
    for (
      let i = 0;
      i < 4 && (node.textContent ?? "").trim().length < 24 && node.parentElement;
      i++
    ) {
      node = node.parentElement;
    }
    const text = (node.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 900);
    return { text, pid: host?.dataset.patientId ?? currentPatientId };
  };

  /** Soltar o NETO sobre um dado abre o raciocínio estruturado daquele ponto. */
  const provoke = async (loadAnalysis = false, point?: { x: number; y: number }) => {
    if (analysisCleared || dragRef.current?.moved) return;
    const { text, pid } = readPointedInfo(point);
    setPatientId(pid);
    setOpen(true);
    setWriting(false);
    setChat([]);
    setAngles([]);
    setFhItems([]);
    setFhIndex(0);
    setFhChecked({});
    setFhAppliedIds({});
    setFhApplied(0);
    setCrcl(null);
    setRenalItems([]);
    setRenalSummary("");
    setRenalChecked({});
    setRenalAppliedIds({});
    setRenalApplied(0);
    setRenalExpanded(false);
    setError(null);
    setInfo(text);

    if (!loadAnalysis) return;

    const p = patients.find((x) => x.id === pid) ?? patients.find((x) => x.id === currentPatientId);
    if (!text || !p) {
      setError("Arraste o NETO e solte-o sobre uma informação do paciente para estruturar o raciocínio.");
      return;
    }

    // Apontou um antimicrobiano: calcula a depuração de creatinina e sugere ajuste renal.
    const atbs = pointedAntimicrobials(p, text);
    if (atbs.length > 0) {
      const cr = creatinineClearance(p);
      setCrcl(cr);
      setRenalLoading(true);
      void (async () => {
        try {
          const res = await runRenal({
            data: {
              context: buildPassometroContext(p),
              info: text,
              renal: renalContextText(p, cr),
              drugs: atbs.map((m) =>
                [m.name, m.dose, m.route, m.freq].filter(Boolean).join(" · ").slice(0, 140),
              ),
            },
          });
          setRenalSummary(res.summary);
          setRenalItems(res.items as RenalItem[]);
        } catch (e) {
          setError(e instanceof Error ? e.message : "Falha ao calcular o ajuste antimicrobiano.");
        } finally {
          setRenalLoading(false);
        }
      })();
    }

    setLoading(true);
    try {
      const res = await runAngles({ data: { context: buildPassometroContext(p), info: text } });
      setAngles(res.angles as Angle[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao montar os raciocínios.");
    } finally {
      setLoading(false);
    }
  };

  /** Aplica os ajustes antimicrobianos marcados como anotações nas condutas. */
  const applyRenal = () => {
    const p = patient;
    const selected = renalItems.filter((_, i) => renalChecked[`r:${i}`]);
    if (!p || !onPatientChange || selected.length === 0) return;
    const now = new Date().toISOString();
    const conducts: Conduct[] = p.conducts.map((c) => ({
      ...c,
      subItems: c.subItems ? [...c.subItems] : [],
    }));
    let applied = 0;
    for (const it of selected) {
      const system: ConductSystem = "infec";
      let target = conducts.find((c) => c.system === system && c.team === "Médica");
      if (!target) {
        target = { team: "Médica", text: "", system, subItems: [], startedAt: now };
        conducts.push(target);
      }
      const label = `AJUSTE RENAL · ${it.drug} · ${it.adjustment}`;
      if (!target.subItems?.some((s) => s.text === label)) {
        target.subItems = [...(target.subItems ?? []), { text: label, date: now }];
        applied++;
      }
    }
    onPatientChange({ ...p, conducts });
    setRenalApplied(applied);
    setRenalAppliedIds((prev) => ({ ...prev, ...renalChecked }));
    setRenalChecked({});
  };

  useEffect(() => {
    setChat([]);
    setQuestion("");
  }, [currentPatientId]);

  const ask = (q: string) => {
    if (!q.trim() || !focusedPatient) return;
    setError(null);
    try {
      const { result } = discussCase(focusedPatient, q.trim().slice(0, 500));
      const content = [
        "### " + result.title,
        ...result.sections.flatMap((section) => ["**" + section.title + "**", ...section.items.map((item) => "- " + item)]),
      ].join("\n\n");
      setChat((previous) => [...previous.slice(-10), { role: "user", content: q }, { role: "assistant", content }]);
    } catch {
      setError("Não consegui analisar os dados deste paciente.");
    }
  };
  const startFasthug = async () => {
    const p = patient;
    if (!p || fhLoading) return;
    setAngles([]);
    setWriting(false);
    setError(null);
    setFhLoading(true);
    setFhApplied(0);
    setFhChecked({});
    setFhIndex(0);
    try {
      const res = await runFasthug({ data: { context: buildPassometroContext(p) } });
      setFhItems(res.items as FhItem[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao revisar o FASTHUG MAIDENS.");
    } finally {
      setFhLoading(false);
    }
  };

  const selectedCount = Object.values(fhChecked).filter(Boolean).length;

  /** Aplica as sugestões marcadas como anotações nas condutas do paciente. */
  const applySelected = () => {
    const p = patient;
    if (!p || !onPatientChange || selectedCount === 0) return;
    const now = new Date().toISOString();
    const conducts: Conduct[] = p.conducts.map((c) => ({
      ...c,
      subItems: c.subItems ? [...c.subItems] : [],
    }));
    let applied = 0;

    for (const item of fhItems) {
      item.suggestions.forEach((text, i) => {
        if (!fhChecked[`${item.key}:${i}`]) return;
        const system = item.system as ConductSystem;
        let target = conducts.find((c) => c.system === system && c.team === "Médica");
        if (!target) {
          target = { team: "Médica", text: "", system, subItems: [], startedAt: now };
          conducts.push(target);
        }
        const label = `FASTHUG MAIDENS (${item.key.replace(/\d/, "")}) · ${text}`;
        if (!target.subItems?.some((s) => s.text === label)) {
          target.subItems = [
            ...(target.subItems ?? []),
            { text: label, date: now, color: "purple" },
          ];
          applied++;
        }
      });
    }

    onPatientChange({ ...p, conducts });
    setFhApplied(applied);
    setFhAppliedIds((prev) => ({ ...prev, ...fhChecked }));
    setFhChecked({});
  };

  return (
    <>
    <div
      ref={rootRef}
      data-neto-root=""
      style={{ left: pos.x, top: pos.y }}
      className="fixed z-[80] select-none print:hidden"
      onPointerDown={startDrag}
      onPointerMove={onMove}
      onPointerUp={(event) => {
        const moved = dragRef.current?.moved;
        dragRef.current = null;
        if (moved) {
          void provoke(true, { x: event.clientX, y: event.clientY });
          return;
        }
        if (atHome) {
          setOpen(true);
          setAtHome(false);
          return;
        }
        const now = Date.now();
        const isDoubleClick = now - lastTapRef.current < 350;
        lastTapRef.current = isDoubleClick ? 0 : now;
        void provoke(isDoubleClick);
      }}
    >
      <div
          className={`relative ${open ? "touch-pan-y" : "touch-none"} cursor-grab text-neto-foreground transition-[width,padding,border-radius] duration-300 active:cursor-grabbing ${open ? `neto-panel ${expanded ? "w-[min(720px,calc(100vw-2rem))]" : "w-[330px] max-w-[92vw]"} rounded-[24px] p-3` : atHome ? "h-11 w-11 cursor-grab rounded-full" : "neto-glass h-14 w-14 cursor-grab rounded-full"}`}
      >
        <img
          src={netoAvatar}
          alt="Axon"
          width={512}
          height={512}
          className={`pointer-events-none absolute z-10 object-contain drop-shadow-lg transition-all duration-300 ${open ? "-left-3 -top-5 h-[72px] w-[72px]" : atHome ? "left-1/2 top-1/2 h-[42px] w-[42px] -translate-x-1/2 -translate-y-1/2" : "left-1/2 top-1/2 h-[52px] w-[52px] -translate-x-1/2 -translate-y-1/2"}`}
        />
        <span
          aria-hidden
          className={`absolute z-20 rounded-full border-2 border-neto-shell-deep bg-neto-online shadow-sm ${open ? "left-[45px] top-[38px] h-3.5 w-3.5" : atHome ? "left-[26px] top-[26px] h-2.5 w-2.5" : "left-[34px] top-[34px] h-3 w-3"}`}
        />

        <Button
          type="button"
          onPointerDown={startDrag}
          variant="ghost"
          size="icon"
          className={`absolute cursor-grab text-neto-muted hover:bg-neto-panel active:cursor-grabbing ${open ? "left-[58px] top-1.5 h-6 w-6 opacity-60" : "inset-0 z-20 h-full w-full rounded-full opacity-0"}`}
          title="Arrastar o balão"
          aria-label={open ? "Arrastar o balão" : "Abrir Axon"}
        >
          <GripVertical className={`h-3.5 w-3.5 ${open ? "" : "hidden"}`} />
        </Button>

        {open ? (
          <div className="flex min-h-[46px] items-center pl-[64px]">
            <span className="sr-only">Assistente</span>
            <div className="ml-auto flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onPointerDown={(event) => event.stopPropagation()}
                onPointerUp={(event) => event.stopPropagation()}
                onClick={() => onClear({ pos, expanded })}
                disabled={analysisCleared}
                className="h-8 gap-1 rounded-full px-2 text-[11px] font-semibold text-neto-foreground hover:bg-neto-panel-strong"
                title="Limpar análises, buscas e conversa deste painel"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Limpar tudo
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                onClick={toggleExpanded}
                className="h-7 w-7 rounded-full text-neto-muted hover:bg-neto-panel hover:text-neto-foreground"
                title={expanded ? "Reduzir leitura" : "Ampliar leitura"}
                aria-label={expanded ? "Reduzir leitura" : "Ampliar leitura"}
              >
                {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  returnHome();
                }}
                className="h-7 w-7 rounded-full text-neto-muted hover:bg-neto-panel hover:text-neto-foreground"
                aria-label="Fechar"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ) : (
          <span className="sr-only">Assistente</span>
        )}

        {open && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            className={`mt-2 max-h-[min(65dvh,calc(100dvh-140px))] cursor-default touch-pan-y space-y-2.5 overflow-y-auto overscroll-contain ${expanded ? "[zoom:1.12]" : ""}`}
          >
            {analysisCleared ? (
              <section aria-label="Painel limpo" className="axon-reading-surface space-y-2 rounded-xl bg-white p-3 text-slate-900">
                <p role="status" className="text-sm font-semibold">Painel limpo.</p>
                <p className="text-xs">As análises, buscas e conversas desta sessão foram removidas do painel. O prontuário não foi alterado.</p>
                {focusedPatient && <Button type="button" size="sm" onClick={onResume}>Analisar novamente</Button>}
              </section>
            ) : (<>
            {patient && (
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-neto-muted">
                {patient.bed} · {patient.name}
              </p>
            )}
            {focusedPatient && (
              <div className="axon-reading-surface normal-case rounded-xl bg-white p-2 text-left text-slate-900">
                <p className="mb-2 break-words text-xs font-semibold">
                  Axon · Leito {focusedPatient.bed || "não informado"} · {focusedPatient.name}
                </p>
                <DaathCaseDiscussion key={focusedPatient.id} patient={focusedPatient} compact fastHugRequest={fastHugRequest} />
              </div>
            )}
            {loading && (
              <Shimmer className="text-[11px] text-neto-muted">
                Estruturando os raciocínios…
              </Shimmer>
            )}

            {fhLoading && (
              <Shimmer className="text-[11px] text-neto-muted">Revisando FASTHUG MAIDENS…</Shimmer>
            )}

            {(crcl || renalLoading || renalItems.length > 0) && (
              <div className="neto-panel space-y-2 rounded-[18px] p-2.5">
                <button
                  type="button"
                  onClick={() => setRenalExpanded((v) => !v)}
                  className="flex w-full items-center gap-1.5 text-left"
                >
                  {renalExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-neto-muted" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-neto-muted" />
                  )}
                  <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-neto-muted">
                    🧪 Função renal e ajuste antimicrobiano
                  </p>
                  {crcl && !renalExpanded && (
                    <span className="ml-auto shrink-0 text-[10px] font-black !text-white">
                      ClCr {crcl.value} mL/min
                    </span>
                  )}
                  {renalLoading && !renalExpanded && (
                    <Loader2 className="ml-auto h-3 w-3 shrink-0 animate-spin text-neto-muted" />
                  )}
                </button>

                {renalExpanded && (
                  <>
                    {crcl ? (
                      <div className="space-y-0.5">
                        <p className="text-[13px] font-black leading-tight !text-white">
                          ClCr {crcl.value} mL/min
                        </p>
                        <p className={`text-[10px] font-bold ${crcl.bandClass}`}>{crcl.band}</p>
                        <p className="text-[10px] leading-snug text-neto-muted">
                          Cockcroft-Gault · Cr {crcl.creat} {crcl.creatUnit} · {crcl.ageYears} anos
                          · {crcl.weightKg} kg ·{" "}
                          {crcl.sex === "F" ? "feminino (×0,85)" : "masculino"}
                        </p>
                        {crcl.akiFlag && (
                          <p className="text-[10px] font-bold text-clinical-critical">
                            ⚠️ {crcl.akiFlag}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[10px] font-semibold text-neto-muted">
                        Depuração não calculável — falta creatinina, peso, idade ou sexo no
                        passômetro.
                      </p>
                    )}

                    {renalLoading && (
                      <Shimmer className="text-[11px] text-neto-muted">
                        Avaliando ajuste de dose renal…
                      </Shimmer>
                    )}

                    {renalSummary && (
                      <p className="text-[11px] font-semibold leading-relaxed !text-white">
                        {renalSummary}
                      </p>
                    )}

                    {renalItems.length > 0 && (
                      <Button
                        type="button"
                        onClick={applyRenal}
                        disabled={
                          !onPatientChange ||
                          Object.values(renalChecked).filter(Boolean).length === 0
                        }
                        className="h-9 w-full rounded-full bg-neto-online px-3 text-[12px] font-black uppercase tracking-[0.04em] text-neto-shell-deep shadow-lg ring-2 ring-white/40 hover:bg-neto-online/90 disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" /> Aplicar sugestões
                      </Button>
                    )}

                    {renalItems.map((it, i) => {
                      const id = `r:${i}`;
                      const on = !!renalChecked[id];
                      const done = !!renalAppliedIds[id];
                      return (
                        <div
                          key={id}
                          className="space-y-1 rounded-[12px] border border-neto-line bg-neto-panel-strong p-2"
                        >
                          <div className="flex items-start gap-1.5">
                            <p className="text-[11px] font-black leading-snug !text-white">
                              {it.drug}
                            </p>
                            <span
                              className={`ml-auto shrink-0 text-[10px] font-bold ${RISK_META[it.risk].className}`}
                            >
                              {RISK_META[it.risk].label}
                            </span>
                          </div>
                          <p className="text-[10px] leading-snug text-neto-muted">
                            Em uso: {it.current}
                          </p>
                          <button
                            type="button"
                            onClick={() => setRenalChecked((prev) => ({ ...prev, [id]: !on }))}
                            className={`flex w-full items-start gap-2 rounded-[10px] border px-2 py-1.5 text-left text-[11px] font-semibold leading-snug transition-colors ${
                              done
                                ? "border-neto-line !text-[oklch(0.62_0.24_305)]"
                                : on
                                  ? "border-neto-glow bg-neto-glow/20 !text-white"
                                  : "border-neto-line !text-white hover:bg-neto-panel"
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border ${
                                done
                                  ? "border-[oklch(0.62_0.24_305)] bg-[oklch(0.62_0.24_305)] text-white"
                                  : on
                                    ? "border-neto-glow bg-neto-glow text-neto-shell-deep"
                                    : "border-neto-line"
                              }`}
                            >
                              {(on || done) && <Check className="h-3 w-3" />}
                            </span>
                            {it.adjustment}
                          </button>
                          {it.nephro && (
                            <p className="text-[10px] font-semibold leading-snug text-clinical-warning">
                              🛡️ {it.nephro}
                            </p>
                          )}
                          {it.evidence && (
                            <p className="text-[10px] leading-snug text-neto-muted">
                              📚 {it.evidence}
                            </p>
                          )}
                        </div>
                      );
                    })}

                    {renalItems.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() =>
                            void ask(
                              `Considerando ClCr ${crcl ? `${crcl.value} mL/min` : "não calculável"}, discuta o ajuste antimicrobiano e as medidas de preservação da função renal neste paciente.`,
                            )
                          }
                          disabled={asking}
                          className="h-7 rounded-full px-2 text-[10px] font-bold text-neto-foreground hover:bg-neto-panel-strong"
                        >
                          Discutir
                        </Button>
                      </div>
                    )}

                    {renalApplied > 0 && (
                      <p className="text-[10px] font-bold text-clinical-stable">
                        ✅ {renalApplied} ajuste(s) aplicado(s) nas condutas.
                      </p>
                    )}
                  </>
                )}
              </div>
            )}

            {angles.length > 0 && chat.length === 0 && fhItems.length === 0 && !fhLoading && (
              <div className="neto-panel space-y-1.5 rounded-[18px] p-2">
                {angles.slice(0, 3).map((a, i) => (
                  <Button
                    key={i}
                    type="button"
                    variant="ghost"
                    onClick={() => void ask(a.question)}
                    disabled={asking}
                    className="neto-chip h-auto w-full justify-start whitespace-normal rounded-full px-3 py-2 text-left text-[11px] font-semibold leading-snug text-neto-foreground hover:bg-neto-panel-strong"
                  >
                    <Stethoscope className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neto-glow" />
                    {a.label || a.question.slice(0, 60)}
                  </Button>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setFastHugRequest((value) => value + 1)}
                  className="neto-chip h-auto w-full justify-start rounded-full px-3 py-2 text-left text-[11px] font-semibold text-neto-foreground hover:bg-neto-panel-strong"
                >
                  <ClipboardCheck className="h-3.5 w-3.5 text-neto-glow" /> FASTHUG MAIDENS
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setWriting((v) => !v)}
                  className="neto-chip h-auto w-full justify-start rounded-full px-3 py-2 text-left text-[11px] font-semibold text-neto-foreground hover:bg-neto-panel-strong"
                >
                  <PenLine className="h-3.5 w-3.5 text-neto-glow" /> Escrever minha pergunta
                </Button>
              </div>
            )}

            {fhItems.length > 0 &&
              (() => {
                const item = fhItems[Math.min(fhIndex, fhItems.length - 1)];
                if (!item) return null;
                const st = FH_STATUS[item.status];
                return (
                  <div className="neto-panel space-y-2 rounded-[18px] p-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-neto-muted">
                        FASTHUG MAIDENS · {fhIndex + 1}/{fhItems.length}
                      </span>
                      <span className={`ml-auto text-[10px] font-bold ${st.className}`}>
                        {st.label}
                      </span>
                    </div>

                    <p className="text-[12px] font-bold leading-snug !text-white">
                      <span className="mr-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-neto-glow text-[10px] font-black text-neto-shell-deep">
                        {item.key.replace(/\d/, "")}
                      </span>
                      {item.title}
                    </p>
                    <p className="text-[11px] font-semibold leading-relaxed !text-white">
                      {item.assessment}
                    </p>

                    <Button
                      type="button"
                      onClick={applySelected}
                      disabled={selectedCount === 0 || !onPatientChange}
                      className="h-9 w-full rounded-full bg-neto-online px-3 text-[12px] font-black uppercase tracking-[0.04em] text-neto-shell-deep shadow-lg ring-2 ring-white/40 hover:bg-neto-online/90 disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" /> Aplicar sugestões
                      {selectedCount > 0 ? ` (${selectedCount})` : ""}
                    </Button>

                    {item.suggestions.length > 0 ? (
                      <div className="space-y-1">
                        {item.suggestions.map((s, i) => {
                          const id = `${item.key}:${i}`;
                          const on = !!fhChecked[id];
                          const done = !!fhAppliedIds[id];
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setFhChecked((prev) => ({ ...prev, [id]: !on }))}
                              className={`flex w-full items-start gap-2 rounded-[12px] border px-2 py-1.5 text-left text-[11px] font-semibold leading-snug transition-colors ${
                                done
                                  ? "border-clinical-stable bg-neto-panel-strong !text-white"
                                  : on
                                    ? "border-neto-glow bg-neto-glow/20 !text-white"
                                    : "border-neto-line bg-neto-panel-strong !text-white hover:bg-neto-panel"
                              }`}
                            >
                              <span
                                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border ${
                                  done
                                    ? "border-clinical-stable bg-clinical-stable text-neto-shell-deep"
                                    : on
                                      ? "border-neto-glow bg-neto-glow text-neto-shell-deep"
                                      : "border-neto-line"
                                }`}
                              >
                                {(on || done) && <Check className="h-3 w-3" />}
                              </span>
                              {s}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[10px] font-semibold text-neto-muted">
                        Sem sugestões para este item.
                      </p>
                    )}

                    {item.evidence && (
                      <p className="text-[10px] leading-snug text-neto-muted">📚 {item.evidence}</p>
                    )}

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={fhIndex === 0}
                        onClick={() => setFhIndex((i) => Math.max(0, i - 1))}
                        className="h-7 w-7 rounded-full text-neto-foreground hover:bg-neto-panel-strong"
                        aria-label="Item anterior"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={fhIndex >= fhItems.length - 1}
                        onClick={() => setFhIndex((i) => Math.min(fhItems.length - 1, i + 1))}
                        className="h-7 w-7 rounded-full text-neto-foreground hover:bg-neto-panel-strong"
                        aria-label="Próximo item"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => void ask(`${item.title}: ${item.assessment}`)}
                        disabled={asking}
                        className="ml-auto h-7 rounded-full px-2 text-[10px] font-bold text-neto-foreground hover:bg-neto-panel-strong"
                      >
                        Discutir
                      </Button>
                    </div>

                    {fhApplied > 0 && (
                      <p className="text-[10px] font-bold text-clinical-stable">
                        ✅ {fhApplied} sugestão(ões) aplicada(s) nas condutas do paciente.
                      </p>
                    )}
                  </div>
                );
              })()}

            {(chat.length > 0 || asking) && (
              <Conversation className="axon-reading-surface max-h-[40vh] min-h-[96px] overflow-y-auto rounded-[18px] bg-white text-slate-900">
                <ConversationContent className="gap-2.5 p-2.5">
                  {chat.map((m, i) => (
                    <Message key={i} from={m.role} className="max-w-full">
                      <MessageContent
                        className={
                          m.role === "user"
                            ? "rounded-[15px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-slate-900"
                            : "px-1 py-1 text-[12px] font-semibold leading-relaxed !text-slate-900"
                        }
                      >
                        <MessageResponse className="!text-slate-900">{m.content}</MessageResponse>
                      </MessageContent>
                    </Message>
                  ))}
                  {asking && (
                    <Shimmer className="text-[11px] text-neto-muted">
                      Consultando evidência…
                    </Shimmer>
                  )}
                </ConversationContent>
                <ConversationScrollButton className="border-neto-line bg-neto-panel-strong text-neto-foreground hover:bg-neto-panel" />
              </Conversation>
            )}

            {error && (
              <p className="rounded-[14px] border border-clinical-critical/60 bg-clinical-critical/20 px-3 py-2 text-[11px] font-semibold text-neto-foreground">
                {error}
              </p>
            )}

            {!focusedPatient && (writing || chat.length > 0) && (
              <PromptInput
                onSubmit={({ text }) => {
                  const q = text || question;
                  setQuestion("");
                  void ask(q);
                }}
                className="w-full [&>[data-slot=input-group]]:overflow-hidden [&>[data-slot=input-group]]:rounded-[20px] [&>[data-slot=input-group]]:border-neto-line [&>[data-slot=input-group]]:shadow-none"
              >
                <PromptInputTextarea
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  rows={2}
                  placeholder="Escreva sua pergunta sobre esta informação…"
                  className="max-h-32 min-h-[56px] w-full resize-none !bg-transparent px-3.5 py-2.5 text-[11px] leading-relaxed !text-white placeholder:text-neto-muted"
                />
                <PromptInputFooter className="justify-end bg-transparent px-2 pb-1.5 pt-0">
                  <PromptInputSubmit
                    status={asking ? "submitted" : undefined}
                    disabled={asking || !question.trim()}
                    aria-label="Enviar pergunta"
                    className="h-9 w-9 rounded-full bg-neto-glow text-neto-shell-deep shadow-md hover:bg-neto-glow/90"
                  />
                </PromptInputFooter>
              </PromptInput>
            )}
            </>)}
          </div>
        )}
      </div>
    </div>
    </>
  );
}
