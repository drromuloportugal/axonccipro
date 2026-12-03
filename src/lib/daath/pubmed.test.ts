import { describe, expect, it } from "vitest";
import { bibliographicQuery, suggestPubMedQuery } from "./pubmed";
import { searchPubMed } from "./pubmed.server";

const response = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status });

describe("PubMed no Axon", () => {
  it("extrai tema fixo, sem copiar texto do caso", () => {
    expect(
      suggestPubMedQuery({
        diagnoses: [
          { label: "HSA - detalhe interno fictício", kind: "neuro", date: "", category: "current" },
        ],
      }),
    ).toBe("aneurysmal subarachnoid hemorrhage neurocritical care guideline");
    expect(bibliographicQuery("alguem@example.test")).toBeUndefined();
  });

  it("exibe apenas artigos retornados pela consulta", async () => {
    const calls: string[] = [];
    const f: typeof fetch = async (url) => {
      calls.push(String(url));
      return calls.length === 1
        ? response({ esearchresult: { idlist: ["123"] } })
        : response({
            result: { "123": { title: "Teste", pubdate: "2026", authors: [{ name: "A B" }] } },
          });
    };
    const r = await searchPubMed("test search ncbi path", f);
    expect(r).toMatchObject({
      status: "ok",
      articles: [{ pmid: "123", title: "Teste", authors: ["A B"] }],
    });
    expect(calls[0]).toContain("esearch.fcgi");
    expect(calls[1]).toContain("esummary.fcgi");
  });

  it("usa o índice MED como alternativa e rejeita publicações sem PMID", async () => {
    const f: typeof fetch = async (url) =>
      String(url).includes("ncbi")
        ? response({}, 429)
        : response({
            resultList: {
              result: [
                { source: "PPR", pmid: "1", title: "Preprint" },
                { source: "MED", pmid: "2", title: "Artigo indexado" },
              ],
            },
          });
    const result = await searchPubMed("test europe path", f);
    expect(result).toMatchObject({ status: "ok", articles: [{ pmid: "2" }] });
    expect(result.articles).toHaveLength(1);
  });

  it("não disfarça falha como busca sem artigos", async () => {
    expect(await searchPubMed("test unavailable", async () => response({}, 503))).toEqual({
      status: "unavailable",
      articles: [],
    });
  });
});
