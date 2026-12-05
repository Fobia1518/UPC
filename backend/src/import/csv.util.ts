export interface CsvRecord {
  /** Número de línea físico en el archivo (1 = cabecera). */
  line: number;
  /** Línea cruda tal cual aparece en el archivo (para trazabilidad). */
  raw: string;
  values: string[];
}

/** Divide una línea CSV respetando comillas y comillas escapadas ("" ). */
export function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      values.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  values.push(current);
  return values;
}

/** Parsea el texto completo del CSV conservando el número de línea físico. */
export function parseCsv(text: string): CsvRecord[] {
  const lines = text.split(/\r?\n/);
  const records: CsvRecord[] = [];
  lines.forEach((raw, index) => {
    if (raw.trim().length === 0) return;
    records.push({ line: index + 1, raw, values: parseCsvLine(raw) });
  });
  return records;
}
