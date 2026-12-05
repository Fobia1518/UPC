import * as fs from 'fs';
import * as path from 'path';
import { parseCsv } from './csv.util';
import { validateRecords } from './validate';

/**
 * Prueba de la estrategia de importación contra el CSV OFICIAL
 * (D-06/D-12 aprobados): 120 = 108 cargadas + 12 en cuarentena.
 */
const csvPath = path.resolve(__dirname, '../../../data/productos.csv');
const records = parseCsv(fs.readFileSync(csvPath, 'utf8'));
const result = validateRecords(records);

describe('auditoría del CSV oficial data/productos.csv', () => {
  it('el archivo tiene 120 filas de datos más la cabecera', () => {
    expect(records.length).toBe(121);
  });

  it('reconcilia 120 = 108 cargadas + 12 en cuarentena', () => {
    expect(result.rows).toHaveLength(108);
    expect(result.quarantined).toHaveLength(12);
    expect(result.rows.length + result.quarantined.length).toBe(120);
  });

  it('las 12 filas en cuarentena son exactamente las esperadas', () => {
    const lines = result.quarantined.map((row) => row.line).sort((a, b) => a - b);
    expect(lines).toEqual([11, 17, 32, 39, 45, 76, 81, 86, 91, 101, 106, 116]);
  });

  it('el desglose de motivos coincide con la auditoría', () => {
    const byReason = new Map<string, number>();
    for (const row of result.quarantined) {
      for (const reason of row.reasons) {
        byReason.set(reason, (byReason.get(reason) ?? 0) + 1);
      }
    }
    expect(Object.fromEntries(byReason)).toEqual({
      DUPLICATE_UPC: 2,
      UPC_FORMAT: 3,
      MISSING_DESCRIPTION: 1,
      MISSING_CATEGORY: 1,
      MISSING_SUBCATEGORY: 1,
      SUBCATEGORY_MISMATCH: 1,
      INVALID_DATE: 2,
      COLUMN_COUNT: 1,
    });
  });

  it('las filas cargadas con warnings son exactamente las esperadas', () => {
    const warned = result.rows
      .filter((row) => row.warnings.length > 0)
      .map((row) => ({ line: row.line, warnings: row.warnings }));
    expect(warned).toEqual([
      { line: 49, warnings: ['UPC_CHECKSUM'] },
      { line: 54, warnings: ['TRIM'] },
      { line: 62, warnings: ['UPPERCASE'] },
      { line: 96, warnings: ['SOURCE_ID_DUPLICATE'] },
      { line: 111, warnings: ['DATE_ORDER'] },
    ]);
  });

  it('genera 5 categorías y 17 subcategorías canónicas', () => {
    const categories = new Set(result.rows.map((row) => row.categoryCode));
    const subcategories = new Set(result.rows.map((row) => row.subCategoryCode));
    expect([...categories].sort()).toEqual(['BEB', 'LAC', 'LIM', 'PAN', 'SNK']);
    expect(subcategories.size).toBe(17);
  });

  it('no inventa datos: el UPC inválido de 11 dígitos queda en cuarentena sin rellenar ceros', () => {
    const row = result.quarantined.find((r) => r.line === 32);
    expect(row?.reasons).toContain('UPC_FORMAT');
    expect(row?.raw).toContain('10433218194');
    expect(row?.raw).not.toContain('010433218194');
  });

  it('preserva los ceros iniciales de los UPC válidos', () => {
    const withLeadingZero = result.rows.filter((row) => row.upcCode.startsWith('0'));
    expect(withLeadingZero.length).toBeGreaterThan(0);
    for (const row of withLeadingZero) {
      expect(row.upcCode).toMatch(/^\d{12}$/);
    }
  });
});
