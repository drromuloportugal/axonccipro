import { describe, expect, it } from "vitest";
import type { Patient } from "@/data/patients";
import { discussCase, searchCaseReferences } from "./discussion";

const simulated = {
  id: "ficticio",
  name: "Paciente fictício",
  bed: "Teste",
  age: 42,
  sex: "F",
  weight: 65,
  height: 165,
  admissionHosp: "",
  admissionICU: "",
  daysHosp: 1,
  daysICU: 1,
  attending: "",
  team: "",
  severity: "attention",
  diagnoses: [],
  social: {},
  allergies: [],
  procedures: [],
  medications: [],
  exams: [],
  conducts: [],
  goals: [],
  state: {
    glasgow: 0,
    rass: 0,
    pam: 0,
    dva: null,
    vent: "",
    fio2: 0,
    diurese: 0,
    temp: 0,
    dieta: "",
  },
} satisfies Patient;

describe("discussão fictícia local da Daath", () => {
  it("monta rascunho sem mudar o registro", () => {
    const before = structuredClone(simulated);
    const { result } = discussCase(
      simulated,
      "Rascunhe as próximas 12 horas",
      undefined,
      new Date("2026-11-10T12:00:00"),
    );
    expect(result.title).toContain("12 horas");
    expect(result.sections[0].items.join(" ")).toContain("reconciliação medicamentosa");
    expect(result.sections[1].items.join(" ")).toContain("Não use o rascunho como prescrição");
    expect(simulated).toEqual(before);
  });
  it("consulta termos com ou sem acento e não inventa referências", () => {
    expect(searchCaseReferences("buscar referências sobre sépse")).toEqual(
      searchCaseReferences("buscar referencias sobre sepse"),
    );
    expect(searchCaseReferences("buscar sepse").length).toBeGreaterThan(0);
    expect(searchCaseReferences("buscar SBAR").some((x) => x.code === "DAATH-SBAR")).toBe(true);
    expect(searchCaseReferences("busque 000termoinexistente000")).toEqual([]);
  });
  it("mantém o foco clínico quando a pergunta seguinte pede explicação", () => {
    expect(discussCase(simulated, "Por que?", "ventilation").intent).toBe("ventilation");
  });
  it("explica quando não reconhece uma pergunta", () => {
    expect(discussCase(simulated, "Qual o melhor filme?").result.title).toContain("Não reconheci");
  });
});
