import { z } from "zod";

export const caseIds = ["handoff", "round", "documentation"] as const;
export const topicIds = ["sbar", "pending", "gaps"] as const;
export type CaseId = (typeof caseIds)[number];
export type TopicId = (typeof topicIds)[number];

export const TrainingInput = z.strictObject({
  caseId: z.enum(caseIds),
  topicId: z.enum(topicIds),
});

export const topics: Record<TopicId, string> = {
  sbar: "Como eu apresentaria em SBAR?",
  pending: "Como organizo as pendências?",
  gaps: "O que ainda não foi registrado?",
};

type TrainingCase = {
  title: string;
  scenario: string;
  replies: Record<TopicId, string>;
};

export const cases: Record<CaseId, TrainingCase> = {
  handoff: {
    title: "Passagem de plantão",
    scenario:
      "Na UTI simulada, uma transferência interna foi planejada. A equipe de origem registrou o pedido. O aceite da unidade de destino e a previsão do transporte ainda não constam no registro.",
    replies: {
      sbar: "S — A transferência interna está pendente.\nB — A equipe de origem já registrou o pedido.\nA — Não há aceite nem previsão de transporte documentados.\nR — Solicitar ao próximo plantão que confirme o aceite e combine com a equipe de origem quando atualizar o registro.",
      pending:
        "Separe duas pendências: confirmar o aceite com a unidade de destino e conferir a previsão com o transporte. Combine quem vai fazer cada contato e quando a equipe deve receber a atualização.",
      gaps: "Faltam o aceite da unidade de destino e a previsão do transporte. Não confunda “pedido registrado” com “transferência confirmada”.",
    },
  },
  round: {
    title: "Round multiprofissional",
    scenario:
      "No round simulado, uma tarefa de orientação à família aparece como pendente. Enfermagem e equipe médica discutiram a tarefa, mas não ficou definido quem fará o primeiro contato nem quando.",
    replies: {
      sbar: "S — A orientação à família segue pendente.\nB — Enfermagem e equipe médica discutiram a tarefa no round.\nA — Não foi registrado quem fará o contato nem quando.\nR — Combinar um responsável, um prazo e onde registrar o retorno.",
      pending:
        "Feche a tarefa em três campos: responsável pelo primeiro contato, prazo combinado e local do registro. Até confirmar esses campos, mantenha a tarefa como pendente.",
      gaps: "Faltam o nome da função responsável e o prazo acordado. A discussão no round não comprova que o contato foi realizado.",
    },
  },
  documentation: {
    title: "Registro incompleto",
    scenario:
      "No cenário simulado, a passagem verbal informa que um exame foi realizado. No painel aparece apenas a solicitação. O resultado e o comprovante de realização não estão disponíveis.",
    replies: {
      sbar: "S — Há uma divergência sobre a realização de um exame.\nB — O exame foi referido na passagem verbal e consta como solicitado no painel.\nA — Não há confirmação de realização nem resultado disponível.\nR — Conferir o registro de origem e avisar a equipe quando a divergência for esclarecida.",
      pending:
        "Mantenha uma tarefa de verificação: conferir o registro de origem e atualizar o status conforme o que estiver documentado. Não marque o exame como concluído com base apenas na passagem verbal.",
      gaps: "Faltam confirmação de realização e resultado. Registre a origem de cada informação: relato verbal para a realização e painel para a solicitação.",
    },
  },
};

/** Apenas conteúdo do catálogo chega ao provedor, nunca dados da requisição bruta. */
export function trainingPrompt(input: unknown) {
  const { caseId, topicId } = TrainingInput.parse(input);
  const selected = cases[caseId];
  return {
    scenario: selected.scenario,
    question: topics[topicId],
    example: selected.replies[topicId],
  };
}
