import { describe, expect, it } from "vitest";
import type { Patient } from "@/data/patients";
import { buildVoiceContext, voiceContextSchema } from "./voiceContext";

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

describe("voz de casos fictícios", () => {
  it("inclui os campos autorizados sem nome, leito, id, texto ou identificação", () => {
    const simulation: Patient = {
      ...simulated,
      id: "ID privado",
      name: "Nome exemplo",
      bed: "VIP123",
      clinicalHistory: "NARRATIVA de exemplo",
      state: { ...simulated.state, pam: 77, glicemia: 121 },
    };
    const ctx = buildVoiceContext(simulation);
    expect(ctx).toMatchObject({ pam: 77, glicemia: 121 });
    expect(JSON.stringify(ctx)).not.toMatch(/ID privado|Nome exemplo|VIP123|NARRATIVA/);
    expect(voiceContextSchema.safeParse({ ...ctx, name: "identificador" }).success).toBe(false);
  });
  it("não trata zeros vazios como sinais vitais válidos", () => {
    expect(buildVoiceContext(simulated)).toMatchObject({
      pam: null,
      glasgow: null,
      glicemia: null,
    });
  });
});
