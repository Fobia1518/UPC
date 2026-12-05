/**
 * Formato de fecha exigido por el PDF §4 / api-contracts.md §1:
 * UTC con segundos y sin milisegundos → `YYYY-MM-DDTHH:mm:ssZ`.
 * Un `Date.toISOString()` normal da `…:ss.000Z`; hay que recortar los ms.
 */
export function formatDate(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

const UTC_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;

/**
 * Parsea una fecha con el formato exacto del contrato y valida el calendario
 * (rechaza, p. ej., `2026-02-30T00:00:00Z` o `15/03/2026 10:00`).
 * Devuelve `null` si no es válida.
 */
export function parseUtcStrict(value: string): Date | null {
  const match = UTC_DATE_RE.exec(value);
  if (!match) return null;

  const [, y, mo, d, h, mi, s] = match;
  const year = Number(y);
  const month = Number(mo);
  const day = Number(d);
  const hour = Number(h);
  const minute = Number(mi);
  const second = Number(s);
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));

  // Round-trip: detecta fechas inexistentes (30 de febrero, mes 13, hora 25…)
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute ||
    date.getUTCSeconds() !== second
  ) {
    return null;
  }

  return date;
}
