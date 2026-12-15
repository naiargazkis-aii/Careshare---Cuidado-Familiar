/** Turns an api error ("API error: 403 - {json}") into a sentence a person can read. */
export function errorText(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e);
  const json = raw.indexOf('{');
  if (json >= 0) {
    try {
      const parsed = JSON.parse(raw.slice(json)) as { message?: string };
      if (parsed.message) return parsed.message;
    } catch {}
  }
  if (/Network request failed|fetch/i.test(raw)) return 'No hay conexión. Inténtalo de nuevo en un momento.';
  return 'Algo no salió bien. Inténtalo de nuevo.';
}
