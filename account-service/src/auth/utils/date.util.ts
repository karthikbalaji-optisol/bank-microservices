/**
 * Converts a dd-mm-yyyy string to ISO 'YYYY-MM-DD' format.
 * Assumes the input has already been validated by @IsDateFormat().
 */
export function parseDateToISO(dmyString: string): string {
  const [day, month, year] = dmyString.split('-');
  return `${year}-${month}-${day}`;
}

/**
 * Normalises a Date object or PostgreSQL date string to 'YYYY-MM-DD'.
 *
 * PostgreSQL `date` columns are returned by the pg driver as plain
 * strings ('YYYY-MM-DD'). TypeORM may also return them as Date objects
 * depending on configuration. This helper handles both.
 */
export function normalizeDateToISO(date: Date | string): string {
  if (typeof date === 'string') {
    // Already 'YYYY-MM-DD' from PostgreSQL
    return date.slice(0, 10);
  }
  // Date object — use UTC to avoid timezone drift
  const y = date.getUTCFullYear();
  const m = (date.getUTCMonth() + 1).toString().padStart(2, '0');
  const d = date.getUTCDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}
