import { describe, expect, it } from "vitest";
import type { Patient } from "@/data/patients";
import { readRecordSection, type LocalRecord } from "./record";

const fixture: LocalRecord & Pick<Patient, "legalRepresentative"> = {
  clinicalHistory: "História fictícia",
  diagnoses: [{ label: "Diagnóstico fictício", date: "2026-01-01", kind: "neutral" }],
  allergies: [],
  medications: [
    {
      name: "Exemplo",
      dose: "Dose fictícia",
      route: "",
      freq: "",
      start: "",
      kind: "neutral",
      active: false,
    },
  ],
  exams: [
    { label: "Sem data", value: "", trend: "flat" },
    { label: "Mais novo", takenAt: "2026-01-10", value: "0", unit: "unidade", trend: "flat" },
  ],
  imaging: [
    {
      id: "exame-ficticio",
      modality: "TC",
      region: "Teste",
      performedAt: "2026-01-08",
      summary: "Exemplo",
    },
  ],
  conducts: [
    { team: "Médica", text: "", subItems: [{ text: "Visível" }, { text: "Oculto", hidden: true }] },
  ],
  goals: [{ text: "Simulada", met: false }],
  legalRepresentative: { phone: "não deve aparecer" },
};

describe("Daath: consulta local somente leitura", () => {
  it("preserva resultado zero e organiza exames datados antes dos sem data", () => {
    const items = readRecordSection(fixture, "exams");
    expect(items.map((item) => item.title)).toEqual(["Mais novo", "TC · Teste", "Sem data"]);
    expect(items[0].details).toContain("Resultado: 0 unidade");
  });
  it("não interpreta ausência de informação como ausência de alergia", () => {
    const items = readRecordSection(fixture, "medications");
    expect(items[0].details[0]).toMatch(/Nenhuma informação registrada/);
    expect(items[1].details).toContain("Marcada como inativa");
  });
  it("omite itens ocultos, não expõe contatos e não altera o objeto de origem", () => {
    const original = structuredClone(fixture);
    const plan = readRecordSection(fixture, "plan");
    expect(plan[0].details).toEqual(["Visível"]);
    expect(plan[1].title).toBe("Meta sem confirmação de conclusão");
    expect(JSON.stringify(readRecordSection(fixture, "summary"))).not.toContain(
      "não deve aparecer",
    );
    expect(fixture).toEqual(original);
  });
});
