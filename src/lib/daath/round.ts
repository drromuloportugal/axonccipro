import type { Patient } from "@/data/patients";
import { runClinicalEngine } from "@/lib/clinicalEngine";

export type RoundSignal = {
  id: string;
  criticalCount: number;
  attentionCount: number;
  missingCount: number;
  highlights: string[];
  unavailable: boolean;
};

/** All active cases; no hardcoded cap, no writes, and one engine run per case. */
export function getRoundPatients(patients: readonly Patient[]): Patient[] {
  const byId = new Map<string, Patient>();
  for (const patient of patients) {
    if (!patient.archived && !patient.discharged && !byId.has(patient.id))
      byId.set(patient.id, patient);
  }
  return [...byId.values()];
}

export function analyzeRound(patients: readonly Patient[], now = new Date()): RoundSignal[] {
  return getRoundPatients(patients).map((patient) => {
    try {
      const { findings, missing } = runClinicalEngine(patient, { intent: "full", now });
      const critical = findings.filter(({ priority }) => priority === "critical");
      const attention = findings.filter(({ priority }) => priority === "attention");
      return {
        id: patient.id,
        criticalCount: critical.length,
        attentionCount: attention.length,
        missingCount: missing.length,
        highlights: [...critical, ...attention].slice(0, 2).map((item) => item.title),
        unavailable: false,
      };
    } catch {
      return {
        id: patient.id,
        criticalCount: 0,
        attentionCount: 0,
        missingCount: 0,
        highlights: [],
        unavailable: true,
      };
    }
  });
}
