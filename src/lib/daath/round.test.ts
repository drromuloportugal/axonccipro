import { describe, expect, it } from "vitest";
import type { Patient } from "@/data/patients";
import { analyzeRound, getRoundPatients } from "./round";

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

describe("round multipaciente do Axon", () => {
  const roster = Array.from({ length: 10 }, (_, i) => ({
    ...simulated,
    id: "caso-" + (i + 1),
    name: "Simulação " + (i + 1),
  }));
  it("processa os dez leitos e mantém cada resultado vinculado ao id correto", () => {
    const before = structuredClone(roster);
    const summaries = analyzeRound(roster);
    expect(summaries).toHaveLength(10);
    expect(summaries.map((item) => item.id)).toEqual(roster.map((patient) => patient.id));
    expect(summaries.every((item) => !item.unavailable)).toBe(true);
    expect(summaries.every((item) => item.missingCount > 0)).toBe(true);
    expect(roster).toEqual(before);
  });
  it("não duplica casos e só inclui pacientes ativos, sem limite fixo", () => {
    const input = [
      ...roster,
      roster[0],
      { ...simulated, id: "alta", discharged: true },
      {
        ...simulated,
        id: "arquivado",
        archived: true,
      },
      { ...simulated, id: "caso-11" },
    ];
    expect(getRoundPatients(input).map((p) => p.id)).toEqual([
      ...roster.map((p) => p.id),
      "caso-11",
    ]);
  });
  it("isola falhas sem interromper os demais casos", () => {
    const malformed = { ...roster[0], diagnoses: "registro inválido" } as unknown as Patient;
    const result = analyzeRound([malformed, roster[1]]);
    expect(result[0]).toMatchObject({ id: "caso-1", unavailable: true });
    expect(result[1]).toMatchObject({ id: "caso-2", unavailable: false });
  });
});
