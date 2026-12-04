import type { Patient } from "@/data/patients";
import { collectFacts } from "@/lib/clinicalEngine/dataset";

export const fastHugSources = {
  original: {
    label: "FASTHUG-MAIDENS · artigo original (2011)",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3203830/",
  },
  nutrition: {
    label: "ASPEN · nutrição em adultos críticos (2021/2022)",
    url: "https://nutritioncare.org/wp-content/uploads/2024/12/Adult-Crit-Ill-Patient-Guidelines-Factsheet.pdf",
  },
  padis: {
    label: "SCCM · atualização PADIS (2025)",
    url: "https://www.sccm.org/clinical-resources/guidelines/guidelines/focused-update-padis-guideline",
  },
  liberation: {
    label: "SCCM · ICU Liberation ABCDEF",
    url: "https://www.sccm.org/clinical-resources/iculiberation-home/abcdef-bundles",
  },
  vte: {
    label: "ASH · tromboprofilaxia de pacientes clínicos",
    url: "https://www.hematology.org/resources/clinical-practice-guidelines/venous-thromboembolism-guidelines/prophylaxis-for-medical-patients",
  },
  ulcer: {
    label: "SCCM/ASHP · sangramento gastrointestinal (2024)",
    url: "https://www.sccm.org/clinical-resources/guidelines/guidelines/sccm-ashp-guideline-prevention-of-ugib",
  },
  glucose: {
    label: "SCCM · controle glicêmico em críticos (2024)",
    url: "https://www.sccm.org/clinical-resources/guidelines/guidelines/guidelines-on-glycemic-control-for-critically-ill",
  },
  sepsis: {
    label: "SCCM/ESICM · Surviving Sepsis Campaign (2026)",
    url: "https://www.sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026",
  },
  renal: {
    label: "KDIGO · lesão renal aguda (diretriz publicada; revisão em desenvolvimento)",
    url: "https://kdigo.org/guidelines/acute-kidney-injury/",
  },
} as const;

type Source = keyof typeof fastHugSources;
type Status = "documented" | "review" | "missing" | "priority";

export const fastHugLabels: Record<Status, string> = {
  documented: "Há registro",
  review: "Revisar indicação",
  missing: "Dado a confirmar",
  priority: "Revisão prioritária",
};

export type FastHugReviewItem = {
  id: string;
  letter: string;
  title: string;
  status: Status;
  evidence: string;
  actions: string[];
  sources: Source[];
};

/** Does not infer protocol adherence from a drug name, free text, or missing chart fields. */
export function buildFastHugReview(patient: Patient): FastHugReviewItem[] {
  const f = collectFacts(patient);
  const meds = f.activeMeds;
  const antimicrobials = f.antimicrobials;
  const acidSuppressant = meds.some(({ name }) =>
    /omeprazol|pantoprazol|esomeprazol|famotidina|lansoprazol/i.test(name),
  );
  const stopsMissing = antimicrobials.filter(
    (m) => !m.end?.trim() && !m.plannedEndISO?.trim(),
  ).length;
  const latestGlucose = f.glicemia != null && f.glicemia > 0 ? f.glicemia : null;
  const labParts = [
    f.creat.value != null ? "creatinina " + f.creat.value : "",
    f.sodio.value != null ? "sódio " + f.sodio.value : "",
    f.potassio.value != null ? "potássio " + f.potassio.value : "",
  ].filter(Boolean);
  const item = (
    id: string,
    letter: string,
    title: string,
    status: Status,
    evidence: string,
    actions: string[],
    sources: Source[],
  ): FastHugReviewItem => ({ id, letter, title, status, evidence, actions, sources });
  return [
    item(
      "feeding",
      "F",
      "Nutrição",
      f.dietSuspended ? "review" : f.diet ? "documented" : "missing",
      f.diet
        ? "Dieta registrada: " +
            f.diet +
            ". Meta, volume entregue e tolerância não são confirmados por esse campo."
        : "Dieta não registrada.",
      [
        "Conferir via, meta nutricional, volume efetivamente administrado e tolerância com a equipe de nutrição.",
        "Se a dieta estiver suspensa, documentar o motivo e os critérios para retomada segura; revisar risco de realimentação quando aplicável.",
      ],
      ["nutrition"],
    ),
    item(
      "analgesia",
      "A",
      "Analgesia",
      f.painAssessed ? "documented" : "missing",
      f.painAssessed
        ? "Há menção de avaliação de dor; confirme escore, hora e resposta."
        : "O motor não identificou avaliação de dor.",
      [
        "Registrar autorrelato quando possível; se não for possível, usar instrumento comportamental validado, como CPOT ou BPS, quando aplicável.",
        "Reavaliar a resposta após intervenção e antes de procedimentos; distinguir dor de agitação.",
      ],
      ["padis", "liberation"],
    ),
    item(
      "sedation",
      "S",
      "Sedação",
      f.rass == null ? "missing" : f.rass <= -3 ? "review" : "documented",
      f.rass == null
        ? "RASS não identificado."
        : "RASS registrado: " + f.rass + ". A meta e a indicação devem ser confirmadas.",
      [
        "Conferir meta e evolução de RASS, indicação, exposição a sedativos e segurança de sedação leve, se aplicável.",
        "Revisar elegibilidade para despertar espontâneo com a equipe; não aplicar automaticamente se houver indicação de sedação profunda ou outro impedimento.",
      ],
      ["padis", "liberation"],
    ),
    item(
      "vte",
      "T",
      "Tromboprofilaxia",
      "review",
      f.vteProphylaxis
        ? "Há registro compatível com profilaxia; isso não confirma adequação, indicação ou administração."
        : "Profilaxia não identificada; isso não significa que esteja indicada.",
      [
        "Avaliar risco trombótico e hemorrágico, sangramento ativo, procedimentos e mobilidade.",
        "Conferir estratégia farmacológica ou mecânica quando aplicável, justificar adiamento ou contraindicação e reavaliar com a equipe.",
      ],
      ["vte"],
    ),
    item(
      "delirium",
      "H",
      "Delirium hiperativo ou hipoativo",
      f.deliriumAssessed ? "documented" : "missing",
      f.deliriumAssessed
        ? "Há menção de rastreio; confirme resultado, hora e se o teste foi aplicável."
        : "Rastreio de delirium não identificado.",
      [
        "Checar nível de alerta antes do rastreio; usar CAM-ICU ou ICDSC quando avaliável e registrar quando não for possível.",
        "Revisar causas reversíveis, sono, orientação, mobilidade e participação da família conforme segurança.",
      ],
      ["padis", "liberation"],
    ),
    item(
      "ulcer",
      "U",
      "Úlcera de estresse",
      "review",
      acidSuppressant
        ? "Há supressor ácido registrado; a indicação não está confirmada."
        : "Supressor ácido não identificado; ausência não é falha sem risco documentado.",
      [
        "Conferir fatores de risco para sangramento e outras indicações para supressor ácido; não pressupor necessidade universal.",
        "Reavaliar diariamente e definir critério para suspensão da profilaxia quando cessar a indicação, inclusive na transferência.",
      ],
      ["ulcer"],
    ),
    item(
      "glucose",
      "G",
      "Glicemia",
      latestGlucose == null
        ? "missing"
        : latestGlucose < 70
          ? "priority"
          : latestGlucose >= 180
            ? "review"
            : "documented",
      latestGlucose == null
        ? "Glicemia válida não identificada."
        : "Glicemia registrada: " + latestGlucose + " mg/dL. Confirme hora e tendência.",
      latestGlucose != null && latestGlucose < 70
        ? [
            "Conferir o horário e o resultado imediatamente no cenário; se a hipoglicemia for atual, acionar o protocolo institucional e reavaliar após o manejo.",
          ]
        : [
            "Revisar tendência, via de nutrição, pausas na dieta e risco de hipoglicemia; se a elevação for persistente, considerar o protocolo institucional de insulinoterapia.",
          ],
      ["glucose"],
    ),
    item(
      "reconciliation",
      "M",
      "Reconciliação medicamentosa",
      meds.length ? "review" : "missing",
      meds.length
        ? meds.length + " medicação(ões) ativa(s) identificada(s); reconciliação não confirmada."
        : "Nenhuma medicação ativa identificada; conferir a lista de origem.",
      [
        "Confrontar medicações habituais, prescrição atual, suspensões e alergias. Identificar discrepâncias não intencionais, especialmente em transições.",
      ],
      ["original"],
    ),
    item(
      "antimicrobials",
      "A",
      "Antimicrobianos",
      f.hasInfectionFocus && !antimicrobials.length
        ? "review"
        : antimicrobials.length
          ? "review"
          : "missing",
      antimicrobials.length
        ? antimicrobials.map((m) => m.name).join(" · ") +
            ". Indicação e adequação precisam de revisão."
        : "Nenhum antimicrobiano ativo identificado na lista.",
      [
        "Conferir foco, culturas, sensibilidade, quadro clínico, exposição anterior e controle do foco.",
        "Quando houver tratamento, reavaliar diariamente espectro, duração, toxicidade e possibilidade de descalonamento; não decidir só pela cultura ou por dias de uso.",
      ],
      ["sepsis", "original"],
    ),
    item(
      "indications",
      "I",
      "Indicação de cada medicamento",
      meds.length ? "review" : "missing",
      "A lista estruturada não confirma indicação individual ou necessidade atual.",
      [
        "Para cada medicamento, validar indicação ativa, objetivo, benefício e risco. Verificar indicações ainda não atendidas e discutir alternativas com a equipe.",
      ],
      ["original"],
    ),
    item(
      "dosing",
      "D",
      "Dose, via e intervalo",
      "review",
      meds.length
        ? "Há medicamentos registrados; o checklist não valida doses automaticamente."
        : "Lista insuficiente para revisão de dose.",
      [
        "Conferir peso de referência, tendência da função renal e hepática, terapia renal substitutiva, via e formulação.",
        "Revisar monitorização terapêutica quando aplicável com a farmácia clínica, sem recalcular ou mudar a prescrição automaticamente.",
      ],
      ["original", "renal"],
    ),
    item(
      "labs",
      "E",
      "Eletrólitos, hematologia e outros exames",
      labParts.length ? "documented" : "missing",
      labParts.length
        ? "Registros encontrados: " +
            labParts.join(" · ") +
            ". Não confirmam coleta recente nem estabilidade."
        : "Creatinina, sódio e potássio não identificados.",
      [
        "Verificar horário e tendência de eletrólitos, função renal, diurese, hemograma e coagulação conforme indicação.",
        "Correlacionar alterações com medicamentos e intervenções e definir quais resultados precisam ser reavaliados, sem presumir necessidade de reposição.",
      ],
      ["renal", "original"],
    ),
    item(
      "safety",
      "N",
      "Alergias, interações, duplicidades e efeitos adversos",
      "review",
      patient.allergies?.length
        ? "Alergias ou intolerâncias constam no cadastro; confirme agente e tipo de reação."
        : "Nenhuma informação de alergia na lista consultada; não equivale a negar alergia.",
      [
        "Conferir alergias, incompatibilidades, duplicidades por princípio ativo ou classe, interações com a dieta e efeitos adversos.",
        "Validar riscos em fonte de interações ou com a farmácia clínica; não interpretar ausência de alerta como ausência de risco.",
      ],
      ["original"],
    ),
    item(
      "stop",
      "S",
      "Datas de término ou reavaliação",
      "review",
      antimicrobials.length
        ? stopsMissing +
            " de " +
            antimicrobials.length +
            " antimicrobiano(s) sem término identificado nos campos estruturados."
        : "Nenhum antimicrobiano ativo identificado; conferir também as demais terapias temporárias.",
      [
        "Definir data ou critério de reavaliação para terapias temporárias, incluindo antimicrobianos, corticoides e profilaxias quando aplicável.",
        "Conferir resposta e motivo da manutenção antes de suspender; não interromper automaticamente.",
      ],
      ["sepsis", "original"],
    ),
  ];
}
