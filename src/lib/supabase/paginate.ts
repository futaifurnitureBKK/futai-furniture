// Supabase/PostgREST caps a single request at 1000 rows. Any query that can
// plausibly grow past that (no .eq("id", ...) / .single() scoping it to one
// row) must page through with this instead of awaiting the query directly,
// or it silently truncates once the table passes 1000 rows — e.g. the
// leads table bug where "ALL" only showed the most recent 1000 leads.
export async function fetchAllRows<T>(
  withRange: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<{ data: T[]; error: { message: string } | null }> {
  const pageSize = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await withRange(from, from + pageSize - 1);
    if (error) return { data: rows, error };
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return { data: rows, error: null };
}
