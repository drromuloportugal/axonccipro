import type { Patient } from "@/data/patients";
import {
  detectIntent,
  DOMAIN_LABEL,
  PRIORITY_META,
  runClinicalEngine,
  type Domain,
  type EngineIntent,
  type EvidenceRef,
} from "@/lib/clinicalEngine";
import { evidenceByDomain } from "@/lib/clinicalEngine/evidence";
import { INTENT_DOMAINS } from "@/lib/clinicalEngine/intent";

export type DiscussionReply = {
  title: string;
  sections: { title: string; items: string[] }[];
  references?: EvidenceRef[];
};

export const discussionActions = [
  "Analise o caso",
  "Quais dados faltam?",
  "Rascunhe as próximas 12 horas",
  "FASTHUG-MAIDENS",
  "Buscar referências",
] as const;

export const normalize = (input: string) =>
  input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

function uniqueReferences(refs: EvidenceRef[]) {
  return [
    ...new Map(
      refs.filter((ref) => ref.url.startsWith("https://")).map((ref) => [ref.code, ref]),
    ).values(),
  ];
}

const catalog = uniqueReferences([
  ...(Object.keys(DOMAIN_LABEL) as Domain[]).flatMap(evidenceByDomain),
  {
    code: "DAATH-SBAR",
    society: "AHRQ TeamSTEPPS",
    document: "SBAR",
    version: "TeamSTEPPS 3.0",
    year: 2023,
    topic: "Comunicação e passagem de plantão SBAR",
    statement:
      "Estrutura comunicação em situação, contexto, avaliação e recomendação ou solicitação.",
    url: "https://www.ahrq.gov/teamstepps-program/curriculum/communication/tools/sbar.html",
  },
  {
    code: "DAATH-ICULIB",
    society: "SCCM",
    document: "ICU Liberation Bundle (A-F)",
    version: "ICU Liberation",
    year: 2018,
    topic: "Pacote ABCDEF em UTI",
    statement:
      "Organização do cuidado em torno de dor, despertar e respiração espontânea, sedação, delirium, mobilidade e família.",
    url: "https://sccm.org/clinical-resources/iculiberation-home/abcdef-bundles",
  },
]);

export function searchCaseReferences(input: string): EvidenceRef[] {
  const words = normalize(input).match(/[a-z0-9-]+/g) ?? [];
  const excluded = new Set([
    "sobre",
    "para",
    "com",
    "que",
    "qual",
    "quais",
    "buscar",
    "busque",
    "pesquise",
    "diretrizes",
    "referencias",
    "literatura",
    "evidencias",
    "uma",
    "umas",
    "uns",
    "tem",
    "dos",
    "das",
    "mostrar",
    "mostre",
  ]);
  const terms = [...new Set(words.filter((word) => word.length > 2 && !excluded.has(word)))].slice(
    0,
    12,
  );
  if (!terms.length) return [];
  return catalog
    .map((ref) => {
      const heading = normalize([ref.topic, ref.document, ref.society, ref.version].join(" "));
      const content = normalize(ref.statement);
      return {
        ref,
        score: terms.reduce(
          (sum, term) => sum + (heading.includes(term) ? 3 : content.includes(term) ? 1 : 0),
          0,
        ),
      };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(({ ref }) => ref);
}

type Turn = { result: DiscussionReply; intent?: EngineIntent };

export function discussCase(
  patient: Patient,
  input: string,
  previous?: EngineIntent,
  now?: Date,
): Turn {
  const q = normalize(input);
  const followup = /^(e\s+)?(por que|porque|explique|justifique|detalhe|por qual motivo)\b/.test(q);
  const plan = /plano|rascunh|condut|proximas|12\s*h/.test(q);
  const reference = /busc|pesquis|diretriz|guideline|evidenc|referenc|literatura/.test(q);
  const diagnosis =
    /diagnostic|hipotese|situa[cç]ao|prioridad|achado|anal|revis|resum|consider/.test(q);
  const detected = detectIntent(q);
  const intent = plan
    ? "plan"
    : reference
      ? "guidelines"
      : detected !== "full"
        ? detected
        : followup && previous
          ? previous
          : "full";

  if (intent === "full" && !diagnosis && !followup && !/round|plantao|passagem/.test(q)) {
    return {
      result: {
        title: "Não reconheci o foco desta pergunta",
        sections: [
          {
            title: "O que consigo discutir",
            items: [
              "Tente perguntar sobre ventilação, hemodinâmica, infecção, função renal, escores, pendências ou um rascunho para 12 horas. Para consultar a biblioteca, escreva “buscar” seguido do tema.",
            ],
          },
        ],
      },
    };
  }
  if (intent === "guidelines") {
    const generic =
      /^(buscar|busque|mostrar|mostre)?\s*(referencias|diretrizes|evidencias)( do caso)?[?!.]*$/.test(
        q,
      );
    const engine = generic ? runClinicalEngine(patient, { intent: "full", now }) : undefined;
    const refs = generic
      ? uniqueReferences(engine?.guidelines ?? []).slice(0, 6)
      : searchCaseReferences(input);
    return {
      intent: previous,
      result: {
        title: generic ? "Referências ligadas aos achados do caso" : "Busca na biblioteca do AXON",
        sections: [
          {
            title: "Resultado",
            items: [
              refs.length
                ? "Confira a versão, a população e o texto original antes de aplicar ao cenário."
                : "Não encontrei referências nesta busca. Tente um tema como ventilação, sepse ou delirium.",
            ],
          },
        ],
        references: refs,
      },
    };
  }

  const engine = runClinicalEngine(patient, { intent, now });
  const sections: DiscussionReply["sections"] = [];
  const add = (title: string, items: string[]) => {
    if (items.length) sections.push({ title, items });
  };
  const refs: EvidenceRef[] = [];
  const relevant = engine.findings.filter((finding) => finding.priority !== "adequate");
  const findings = (relevant.length ? relevant : engine.findings).slice(0, 6);
  if (intent === "plan") {
    const items = [
      ...new Set(engine.plan.map((task) => PRIORITY_META[task.priority].label + " · " + task.text)),
    ].slice(0, 12);
    add("Rascunho para revisão no cenário", items);
    add("Antes de fechar o plano", [
      "Confirme a hora e a origem dos dados, os critérios aplicáveis ao caso e as contraindicações.",
      "No round simulado, combine responsável, critério de reavaliação e prazo. Não use o rascunho como prescrição.",
    ]);
    for (const finding of findings) {
      for (const rec of finding.recommendations) if (rec.evidence) refs.push(rec.evidence);
    }
  } else if (intent === "scores") {
    add(
      "Escores do motor",
      engine.scores
        .slice(0, 12)
        .map((score) =>
          score.available
            ? score.label + ": " + String(score.value) + " · " + score.interpretation
            : score.label +
              ": não calculado" +
              (score.missing.length ? " · faltam " + score.missing.join(", ") : ""),
        ),
    );
  } else if (intent === "fasthug") {
    add(
      "FASTHUG-MAIDENS",
      engine.fasthug.map((item) => item.letter + " · " + item.title + ": " + item.assessment),
    );
    for (const item of engine.fasthug) if (item.evidence) refs.push(item.evidence);
  } else if (intent === "timeline") {
    add(
      "Eventos documentados",
      engine.timeline.map((item) => (item.at ? item.at + " · " : "") + item.label),
    );
  } else if (intent !== "pending") {
    if (intent === "full")
      add("Síndromes sinalizadas pelo motor (não confirmadas)", engine.problems);
    add(
      "Achados e por que foram sinalizados",
      findings.map(
        (finding) =>
          PRIORITY_META[finding.priority].label +
          " · " +
          finding.title +
          (finding.why.length ? "\n" + finding.why.join(" · ") : ""),
      ),
    );
    for (const finding of findings) {
      for (const rec of finding.recommendations) if (rec.evidence) refs.push(rec.evidence);
    }
    if (!findings.length)
      add("Limite da análise", [
        "Nenhuma regra disparou neste foco. Isso não exclui um problema clínico.",
      ]);
  }
  add(
    "Dados faltantes a conferir",
    engine.missing.slice(0, 8).map((item) => item.label + ": " + item.impact),
  );
  if (intent === "pending" && !engine.missing.length)
    add("Dados faltantes", [
      "O motor não apontou lacunas neste recorte. Revise os registros antes de concluir.",
    ]);
  if (!sections.length)
    add("Sem dados suficientes", [
      "O registro não tem informações suficientes para responder neste foco.",
    ]);
  const domains = INTENT_DOMAINS[intent];
  if (!refs.length && domains.length) refs.push(...domains.flatMap(evidenceByDomain));
  return {
    intent,
    result: {
      title: intent === "plan" ? "Plano simulado para as próximas 12 horas" : engine.intentLabel,
      sections,
      references: uniqueReferences(refs).slice(0, 6),
    },
  };
}
