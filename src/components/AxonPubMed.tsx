import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Patient } from "@/data/patients";
import { runPubMedSearch } from "@/lib/daath/pubmed.functions";
import {
  bibliographicQuery,
  pubMedArticleUrl,
  suggestPubMedQuery,
  type PubMedArticle,
  type PubMedResponse,
} from "@/lib/daath/pubmed";

export function PubMedArticles({ articles }: { articles: PubMedArticle[] }) {
  return (
    <ol className="space-y-2">
      {articles.map((article) => (
        <li key={article.pmid} className="rounded-lg border bg-background p-2.5 text-xs">
          <a
            href={pubMedArticleUrl(article.pmid)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-primary underline underline-offset-2"
          >
            {article.title} <ExternalLink className="inline size-3" aria-hidden="true" />
          </a>
          <p className="mt-1 text-muted-foreground">
            {[article.authors.join(", "), article.journal, article.date, "PMID " + article.pmid]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </li>
      ))}
    </ol>
  );
}

export function AxonPubMed({ patient }: { patient: Patient }) {
  const run = useServerFn(runPubMedSearch);
  const [query, setQuery] = useState(() => suggestPubMedQuery(patient));
  const [searched, setSearched] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<PubMedResponse>();
  const valid = bibliographicQuery(query);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || !valid) return;
    setPending(true);
    setResult(undefined);
    setSearched(valid);
    try {
      setResult(await run({ data: { query: valid } }));
    } catch {
      setResult({ status: "unavailable", articles: [] });
    } finally {
      setPending(false);
    }
  }
  return (
    <section aria-label="Busca no PubMed" className="space-y-2 rounded-lg border bg-muted/25 p-3">
      <h4 className="text-sm font-semibold">Evidência bibliográfica · PubMed</h4>
      <p className="text-xs text-muted-foreground">
        Apenas o tema de pesquisa é enviado. Não inclua nome, leito ou dados de identificação.
      </p>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <label className="min-w-40 flex-1 space-y-1 text-xs font-medium">
          Tema no PubMed
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={160}
            autoComplete="off"
            className="h-9 w-full rounded-lg border bg-background px-2 text-xs"
          />
        </label>
        <Button type="submit" size="sm" disabled={!valid || pending}>
          <Search className="size-4" aria-hidden="true" /> Buscar no PubMed
        </Button>
      </form>
      <div aria-live="polite">
        {pending && (
          <p role="status" className="text-xs">
            Consultando artigos no PubMed…
          </p>
        )}
        {result && <p className="mb-2 text-xs text-muted-foreground">Busca: {searched}</p>}
        {result?.status === "ok" &&
          (result.articles.length ? (
            <PubMedArticles articles={result.articles} />
          ) : (
            <p className="text-xs">
              Nenhum artigo encontrado. Tente termos mais amplos ou em inglês.
            </p>
          ))}
        {result?.status === "unavailable" && (
          <p className="text-xs">
            A consulta não respondeu agora. Tente novamente ou{" "}
            <a
              className="text-primary underline"
              href={"https://pubmed.ncbi.nlm.nih.gov/?term=" + encodeURIComponent(searched)}
              target="_blank"
              rel="noopener noreferrer"
            >
              abra esta busca no PubMed
            </a>
            .
          </p>
        )}
      </div>
    </section>
  );
}
