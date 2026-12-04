import { describe, expect, it } from "vitest";
import type { Patient } from "@/data/patients";
import { buildFastHugReview } from "./fasthugReview";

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

describe("FASTHUG MAIDENS em UTI adulta", () => {
  it("cobre os 14 itens originais com ações e fonte separadas", () => {
    const rows = buildFastHugReview(simulated);
    expect(rows.map(({ letter }) => letter).join("")).toBe("FASTHUGMAIDENS");
    expect(rows.every((row) => row.actions.length > 0 && row.sources.length > 0)).toBe(true);
    expect(rows.find((row) => row.id === "indications")?.letter).toBe("I");
    expect(rows.find((row) => row.id === "dosing")?.letter).toBe("D");
  });
  it("não pressupõe falha, adequação ou ausência de alergia por falta de dados", () => {
    const rows = buildFastHugReview(simulated);
    expect(rows.find((row) => row.id === "ulcer")).toMatchObject({
      status: "review",
      sources: ["ulcer"],
    });
    expect(rows.find((row) => row.id === "safety")?.evidence).toContain("não equivale");
    expect(rows.find((row) => row.id === "glucose")).toMatchObject({ status: "missing" });
  });
  it("sinaliza glicemia baixa registrada sem alterar o caso", () => {
    const patient: Patient = { ...simulated, state: { ...simulated.state, glicemia: 60 } };
    const copy = structuredClone(patient);
    expect(buildFastHugReview(patient).find((row) => row.id === "glucose")?.status).toBe(
      "priority",
    );
    expect(patient).toEqual(copy);
  });
});
