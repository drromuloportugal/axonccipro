import type { Patient } from "@/data/patients";

export type PubMedArticle = {
  pmid: string;
  title: string;
  journal: string;
  date: string;
  authors: string[];
};

export type PubMedResponse =
  | { status: "ok"; articles: PubMedArticle[] }
  | { status: "unavailable"; articles: [] };

export function bibliographicQuery(raw: string) {
  const q = raw.trim().replace(/\s+/g, " ");
  if (q.length < 3 || q.length > 160 || /[@\r\n]|\b(?:\d[ .()-]*){7,}/.test(q)) {
    return undefined;
  }
  return q;
}

// Only send fixed medical terms derived from the case, never its chart text.
const topics: [RegExp, string][] = [
  [
    /hemorragia subaracn|\bhsa\b|aneurism|vasoespasmo/,
    "aneurysmal subarachnoid hemorrhage neurocritical care guideline",
  ],
  [
    /hemorragia intracerebral|avc hemorr|\bavch\b/,
    "spontaneous intracerebral hemorrhage guideline",
  ],
  [/avc isqu|isquemia cerebral|\bavci\b/, "acute ischemic stroke guideline critical care"],
  [/epilep|convuls/, "status epilepticus critical care guideline"],
  [
    /desmam|traqueost|traqueo/,
    "tracheostomy ventilator liberation critical care systematic review",
  ],
  [/ventil|\bsdra\b|gasometr/, "mechanical ventilation critical care guidelines"],
  [/aspirac|pneumoni/, "aspiration pneumonia adults systematic review"],
  [/antimicrob|antibiot|\bsepse\b|infecc|septic/, "surviving sepsis campaign adult guideline"],
  [/renal|rim|creatinin|diures/, "acute kidney injury intensive care guideline"],
  [/sedac|delirium|agitac/, "delirium sedation adult intensive care guideline PADIS"],
  [/mobiliz|reabilit/, "early mobilization intensive care systematic review"],
];

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export function suggestPubMedQuery(patient: Pick<Patient, "diagnoses">, question = "") {
  const raw = norm(question);
  const match = topics.find(([pattern]) => pattern.test(raw));
  if (match) return match[1];
  const diagnoses = (patient.diagnoses ?? []).filter(
    (item) => item.category !== "inactive" && item.category !== "previous",
  );
  for (const item of diagnoses) {
    const found = topics.find(([pattern]) => pattern.test(norm(item.label ?? "")));
    if (found) return found[1];
  }
  return "intensive care unit adult guideline critical care";
}

export function pubMedArticleUrl(pmid: string) {
  return "https://pubmed.ncbi.nlm.nih.gov/" + pmid + "/";
}
