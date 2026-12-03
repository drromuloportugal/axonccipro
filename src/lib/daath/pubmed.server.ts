import { bibliographicQuery, type PubMedArticle, type PubMedResponse } from "./pubmed";

const eu = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/";
const cache = new Map<string, { until: number; articles: PubMedArticle[] }>();
type Fetcher = typeof fetch;
type Summary = {
  uid?: string;
  title?: string;
  fulljournalname?: string;
  source?: string;
  pubdate?: string;
  authors?: { name?: string }[];
};

async function json<T>(url: URL, fetcher: Fetcher): Promise<T> {
  const res = await fetcher(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(3800),
  });
  if (!res.ok) throw new Error("Bibliography request failed");
  return (await res.json()) as T;
}

function eutils(path: string, params: Record<string, string>) {
  const url = new URL(path, eu);
  for (const [key, value] of Object.entries({
    db: "pubmed",
    retmode: "json",
    tool: "axonpro",
    ...params,
  })) {
    url.searchParams.set(key, value);
  }
  const apiKey = process.env["NCBI_API_KEY"];
  if (apiKey) url.searchParams.set("api_key", apiKey);
  return url;
}

async function ncbi(query: string, f: Fetcher) {
  const search = await json<{ error?: string; esearchresult?: { idlist?: string[] } }>(
    eutils("esearch.fcgi", { term: query, retmax: "5", sort: "relevance" }),
    f,
  );
  const ids = search.esearchresult?.idlist;
  if (search.error || !Array.isArray(ids)) throw new Error("Unexpected PubMed response");
  if (!ids.length) return [];
  const detail = await json<{ result?: Record<string, Summary> }>(
    eutils("esummary.fcgi", { id: ids.join(",") }),
    f,
  );
  if (!detail.result) throw new Error("No PubMed summary");
  return ids.flatMap((id) => {
    const item = detail.result?.[id];
    return item?.title && /^\d+$/.test(id)
      ? [
          {
            pmid: id,
            title: item.title,
            journal: item.fulljournalname || item.source || "",
            date: item.pubdate || "",
            authors: (item.authors ?? []).flatMap(({ name }) => (name ? [name] : [])).slice(0, 3),
          },
        ]
      : [];
  });
}

// Europe PMC fallback restricted to records with a PubMed PMID, never preprints.
async function europe(query: string, f: Fetcher) {
  const url = new URL("https://www.ebi.ac.uk/europepmc/webservices/rest/search");
  url.search = new URLSearchParams({
    query: "SRC:MED AND (" + query + ")",
    format: "json",
    pageSize: "5",
  }).toString();
  const { resultList } = await json<{
    resultList?: {
      result?: {
        source?: string;
        pmid?: string;
        title?: string;
        authorString?: string;
        journalTitle?: string;
        pubYear?: string;
      }[];
    };
  }>(url, f);
  if (!Array.isArray(resultList?.result)) throw new Error("Unexpected Europe PMC response");
  return resultList.result.flatMap((item) =>
    item.source === "MED" && item.pmid && /^\d+$/.test(item.pmid) && item.title
      ? [
          {
            pmid: item.pmid,
            title: item.title,
            journal: item.journalTitle ?? "",
            date: item.pubYear ?? "",
            authors: (item.authorString ?? "").split(", ").filter(Boolean).slice(0, 3),
          },
        ]
      : [],
  );
}

export async function searchPubMed(
  input: string,
  fetcher: Fetcher = fetch,
): Promise<PubMedResponse> {
  const query = bibliographicQuery(input);
  if (!query) return { status: "unavailable", articles: [] };
  const key = query.toLowerCase();
  const cached = cache.get(key);
  if (cached && cached.until > Date.now()) return { status: "ok", articles: cached.articles };
  try {
    let articles;
    try {
      articles = await ncbi(query, fetcher);
    } catch {
      articles = await europe(query, fetcher);
    }
    if (cache.size >= 128) cache.delete(cache.keys().next().value ?? "");
    cache.set(key, { until: Date.now() + 600_000, articles });
    return { status: "ok", articles };
  } catch {
    return { status: "unavailable", articles: [] };
  }
}
