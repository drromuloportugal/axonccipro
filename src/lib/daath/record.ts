import type { Patient } from "@/data/patients";

export type RecordSection = "summary" | "medications" | "exams" | "plan";
export type RecordItem = { title: string; details: string[] };
export type LocalRecord = Pick<
  Patient,
  | "clinicalHistory"
  | "diagnoses"
  | "allergies"
  | "medications"
  | "exams"
  | "imaging"
  | "conducts"
  | "goals"
>;

const categories = {
  previous: "Pregresso",
  current: "Atual",
  inactive: "Inativo",
  complication: "Complicação",
} as const;

export const recordSections: { id: RecordSection; label: string }[] = [
  { id: "summary", label: "Resumo" },
  { id: "medications", label: "Medicações e alergias" },
  { id: "exams", label: "Exames" },
  { id: "plan", label: "Condutas e metas" },
];

const clean = (items: (string | undefined | false)[]) =>
  items.filter((item): item is string => typeof item === "string" && Boolean(item.trim()));

const addLabel = (label: string, value: string | undefined) =>
  value?.trim() && label + ": " + value;

const sortByDate = <T>(items: readonly T[], date: (item: T) => string | undefined) =>
  [...items].sort((a, b) => {
    const stamp = (item: T) => {
      const value = date(item);
      if (!value) return -Infinity;
      const time = Date.parse(value);
      return Number.isFinite(time) ? time : -Infinity;
    };
    const aTime = stamp(a);
    const bTime = stamp(b);
    return aTime === bTime ? 0 : bTime > aTime ? 1 : -1;
  });

/** Read-only view of an already selected chart. No network, mutation or storage. */
export function readRecordSection(patient: LocalRecord, section: RecordSection): RecordItem[] {
  if (section === "summary") {
    const history = patient.clinicalHistory?.trim();
    const diagnoses = sortByDate(patient.diagnoses ?? [], (item) => item.date)
      .filter((item) => item.label?.trim())
      .map((item) => ({
        title: item.label,
        details: clean([item.category && categories[item.category], item.date, item.detail]),
      }));
    return history
      ? [{ title: "História clínica registrada", details: [history] }, ...diagnoses]
      : diagnoses;
  }
  if (section === "medications") {
    const allergies = clean(patient.allergies ?? []);
    return [
      {
        title: "Alergias",
        details: allergies.length ? allergies : ["Nenhuma informação registrada sobre alergias."],
      },
      ...(patient.medications ?? [])
        .filter((item) => item.name?.trim())
        .map((item) => ({
          title: item.name,
          details: clean([
            addLabel("Dose", item.dose),
            addLabel("Via", item.route),
            addLabel("Frequência", item.freq),
            addLabel("Início", item.start),
            addLabel("Término registrado", item.end),
            item.active === true
              ? "Marcada como ativa"
              : item.active === false
                ? "Marcada como inativa"
                : "Status não informado",
          ]),
        })),
    ];
  }
  if (section === "exams") {
    const items = [
      ...(patient.exams ?? [])
        .filter((item) => item.label?.trim())
        .map((item) => ({
          date: item.takenAt,
          title: item.label,
          details: clean([
            addLabel(
              "Resultado",
              item.value?.trim() ? clean([item.value, item.unit]).join(" ") : undefined,
            ),
            addLabel("Data registrada", item.takenAt),
          ]),
        })),
      ...(patient.imaging ?? []).map((item) => ({
        date: item.performedAt,
        title: clean([item.modality, item.region]).join(" · ") || "Exame de imagem",
        details: clean([addLabel("Data registrada", item.performedAt), item.summary]),
      })),
    ];
    return sortByDate(items, (item) => item.date).map(({ title, details }) => ({ title, details }));
  }
  const notes = (patient.conducts ?? []).flatMap((item) => {
    const details = clean([
      item.text,
      ...(item.subItems ?? []).filter((entry) => !entry.hidden).map((entry) => entry.text),
    ]);
    return details.length ? [{ title: "Conduta registrada · " + item.team, details }] : [];
  });
  return [
    ...notes,
    ...(patient.goals ?? [])
      .filter((goal) => goal.text?.trim())
      .map((goal) => ({
        title:
          goal.met === true ? "Meta marcada como atingida" : "Meta sem confirmação de conclusão",
        details: [goal.text],
      })),
  ];
}
