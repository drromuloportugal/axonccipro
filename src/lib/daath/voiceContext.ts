import { z } from "zod";
import type { Patient } from "@/data/patients";
import { collectFacts } from "@/lib/clinicalEngine/dataset";
import { buildFastHugReview } from "./fasthugReview";

const number = z.number().finite().nullable();

export const voiceContextSchema = z.strictObject({
  pam: number,
  glasgow: number,
  rass: number,
  fio2: number,
  glicemia: number,
  temperatura: number,
  ventilacaoInvasiva: z.boolean(),
  focoInfecciosoRegistrado: z.boolean(),
  sinais: z
    .array(
      z.enum([
        "feeding",
        "analgesia",
        "sedation",
        "vte",
        "delirium",
        "ulcer",
        "glucose",
        "reconciliation",
        "antimicrobials",
        "indications",
        "dosing",
        "labs",
        "safety",
        "stop",
      ]),
    )
    .max(14),
});

export function buildVoiceContext(patient: Patient) {
  const facts = collectFacts(patient);
  const state = patient.state;
  const positive = (value: number | null | undefined) =>
    typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
  return voiceContextSchema.parse({
    pam: positive(state?.pam),
    glasgow: positive(state?.glasgow),
    rass: facts.rass ?? null,
    fio2: positive(state?.fio2),
    glicemia: positive(facts.glicemia),
    temperatura: positive(state?.temp),
    ventilacaoInvasiva: facts.invasiveVent,
    focoInfecciosoRegistrado: facts.hasInfectionFocus,
    sinais: buildFastHugReview(patient)
      .filter(({ status }) => status !== "documented")
      .map(({ id }) => id),
  });
}

export type VoiceContext = z.infer<typeof voiceContextSchema>;

export const compactVoiceInstruction = `Você é o Axon, tutor de UTI. Converse em português brasileiro,
com frases curtas e naturais. A sessão é educacional e trata de um único caso fictício selecionado.
Use apenas o contexto estruturado fornecido para falar deste caso. Não invente nomes, sintomas,
valores, datas, resultados, referências nem condutas já executadas. Campos nulos são dados não
informados; flags falsas significam que o registro não sinalizou o item, e não que o problema foi
excluído. Os itens de revisão não confirmam diagnóstico nem falta de adesão. Se a pergunta exigir
informações que você não recebeu, explique o que precisa confirmar no prontuário. Não prescreva,
não dê doses personalizadas e não simule a execução de ordens. Sugira verificações e discussão
com a equipe. Não há ferramentas de gravação ou acesso a outros pacientes. Se lhe pedirem para
mudar de paciente, oriente a trocar de leito no painel e abrir nova sessão.`;

export const voiceLabel: Record<VoiceContext["sinais"][number], string> = {
  feeding: "Nutrição",
  analgesia: "Analgesia",
  sedation: "Sedação",
  vte: "Tromboprofilaxia",
  delirium: "Delirium",
  ulcer: "Úlcera de estresse",
  glucose: "Glicemia",
  reconciliation: "Reconciliação",
  antimicrobials: "Antimicrobianos",
  indications: "Indicações",
  dosing: "Doses e vias",
  labs: "Exames",
  safety: "Alergias e interações",
  stop: "Prazos",
};
