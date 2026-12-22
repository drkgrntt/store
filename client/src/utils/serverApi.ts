// Server-side GraphQL calls for getServerSideProps and API routes. The rest of
// the client goes through Apollo; these only need a single query and no cache.
export async function apiQuery<T>(
  query: string,
  variables: Record<string, unknown> = {}
): Promise<T> {
  const res = await fetch(process.env.NEXT_PUBLIC_API_URL as string, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`API answered ${res.status}`);
  const body = await res.json();
  if (body.errors?.length) throw new Error(body.errors[0].message);
  return body.data as T;
}
