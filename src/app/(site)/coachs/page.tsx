import { permanentRedirect } from "next/navigation";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** The coach list is now the global search, limited to coaches. Shared links keep their filters. */
export default async function CoachesPage({ searchParams }: PageProps) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) if (value) query.set(key, Array.isArray(value) ? value[0]! : value);
  query.set("type", "coachs");
  permanentRedirect(`/recherche?${query}`);
}
