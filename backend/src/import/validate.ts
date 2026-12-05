import { CsvRecord } from './csv.util';
import { parseUtcStrict } from '../common/utils/date.util';

/**
 * Validación pura de filas del CSV (D-06 y D-12, aprobadas).
 *
 * Reglas:
 * - Nada se inventa ni se corrige: ni ceros iniciales, ni `4.24E+11`,
 *   ni la letra O, ni el 30-FEB, ni categorías por prefijo.
 * - Normalizaciones permitidas (solo con warning): `trim` y mayúsculas
 *   en códigos.
 * - Cuarentena con motivo por fila: COLUMN_COUNT, UPC_FORMAT,
 *   DUPLICATE_UPC (repeticiones posteriores), MISSING_DESCRIPTION,
 *   MISSING_CATEGORY, MISSING_SUBCATEGORY, SUBCATEGORY_MISMATCH,
 *   INVALID_DATE.
 * - Warnings (la fila se carga igual): UPC_CHECKSUM (no exigible por el
 *   PDF), TRIM, UPPERCASE, SOURCE_ID_DUPLICATE, DATE_ORDER.
 */

export const QUARANTINE_REASONS = [
  'COLUMN_COUNT',
  'UPC_FORMAT',
  'DUPLICATE_UPC',
  'MISSING_DESCRIPTION',
  'MISSING_CATEGORY',
  'MISSING_SUBCATEGORY',
  'SUBCATEGORY_MISMATCH',
  'INVALID_DATE',
] as const;

export type QuarantineReason = (typeof QUARANTINE_REASONS)[number];

export const WARNING_CODES = [
  'TRIM',
  'UPPERCASE',
  'UPC_CHECKSUM',
  'SOURCE_ID_DUPLICATE',
  'DATE_ORDER',
] as const;

export type WarningCode = (typeof WARNING_CODES)[number];

export interface ValidatedRow {
  line: number;
  raw: string;
  sourceId: number | null;
  upcDescription: string;
  upcCode: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: Date;
  updatedDate: Date;
  addedBy: string;
  modifiedBy: string;
  warnings: WarningCode[];
}

export interface QuarantinedRow {
  line: number;
  raw: string;
  sourceId: number | null;
  reasons: QuarantineReason[];
  warnings: WarningCode[];
}

export interface ValidationResult {
  rows: ValidatedRow[];
  quarantined: QuarantinedRow[];
}

const UPC_RE = /^\d{12}$/;
const EXPECTED_COLUMNS = 9;

/** Columnas: Id,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,DateAdded,UpdatedDate,AddedBy,ModifiedBy */
function checksumUpcA(upc: string): boolean {
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    sum += Number(upc[i]) * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10 === Number(upc[11]);
}

export function validateRecords(
  records: CsvRecord[],
  existingBindings: Record<string, string> = {},
): ValidationResult {
  // La primera línea no vacía es la cabecera
  const dataRecords = records.slice(1);
  const rows: ValidatedRow[] = [];
  const quarantined: QuarantinedRow[] = [];

  const bindings: Record<string, string> = { ...existingBindings };
  const seenUpc = new Set<string>();
  const seenSourceIds = new Map<number, number>();

  for (const record of dataRecords) {
    const reasons: QuarantineReason[] = [];
    const warnings: WarningCode[] = [];
    const values = record.values;

    const sourceIdRaw = values[0]?.trim() ?? '';
    const parsedSourceId = Number(sourceIdRaw);
    const sourceId =
      sourceIdRaw !== '' && Number.isInteger(parsedSourceId)
        ? parsedSourceId
        : null;

    if (values.length !== EXPECTED_COLUMNS) {
      quarantined.push({
        line: record.line,
        raw: record.raw,
        sourceId,
        reasons: ['COLUMN_COUNT'],
        warnings,
      });
      continue;
    }

    const raw = {
      description: values[1],
      upc: values[2],
      category: values[3],
      subcategory: values[4],
      dateAdded: values[5],
      updatedDate: values[6],
      addedBy: values[7],
      modifiedBy: values[8],
    };

    const trimmed = Object.fromEntries(
      Object.entries(raw).map(([key, value]) => [key, value.trim()]),
    ) as typeof raw;

    if (Object.values(raw).some((value, index) => value !== Object.values(trimmed)[index])) {
      warnings.push('TRIM');
    }

    // Normalización admitida: mayúsculas en códigos (con warning)
    let categoryCode = trimmed.category;
    let subCategoryCode = trimmed.subcategory;
    const upperCategory = categoryCode.toUpperCase();
    const upperSubcategory = subCategoryCode.toUpperCase();
    if (categoryCode !== upperCategory || subCategoryCode !== upperSubcategory) {
      warnings.push('UPPERCASE');
      categoryCode = upperCategory;
      subCategoryCode = upperSubcategory;
    }

    const upcCode = trimmed.upc;
    const upcDescription = trimmed.description;

    // --- Motivos de cuarentena ---
    if (!UPC_RE.test(upcCode)) {
      reasons.push('UPC_FORMAT');
    } else if (seenUpc.has(upcCode)) {
      reasons.push('DUPLICATE_UPC');
    }
    if (upcDescription === '') reasons.push('MISSING_DESCRIPTION');
    if (categoryCode === '') reasons.push('MISSING_CATEGORY');
    if (subCategoryCode === '') reasons.push('MISSING_SUBCATEGORY');

    const dateAdded = parseUtcStrict(trimmed.dateAdded);
    const updatedDate = parseUtcStrict(trimmed.updatedDate);
    if (!dateAdded || !updatedDate) reasons.push('INVALID_DATE');

    // Subcategoría con dos padres distintos (solo si hay pareja válida)
    if (
      categoryCode !== '' &&
      subCategoryCode !== '' &&
      !reasons.includes('SUBCATEGORY_MISMATCH')
    ) {
      const bound = bindings[subCategoryCode];
      if (bound !== undefined && bound !== categoryCode) {
        reasons.push('SUBCATEGORY_MISMATCH');
      }
    }

    // --- Warnings ---
    if (UPC_RE.test(upcCode) && !checksumUpcA(upcCode)) {
      warnings.push('UPC_CHECKSUM');
    }
    if (sourceId !== null) {
      if (seenSourceIds.has(sourceId)) warnings.push('SOURCE_ID_DUPLICATE');
      seenSourceIds.set(sourceId, record.line);
    }
    if (dateAdded && updatedDate && updatedDate.getTime() < dateAdded.getTime()) {
      warnings.push('DATE_ORDER');
    }

    if (reasons.length > 0) {
      quarantined.push({
        line: record.line,
        raw: record.raw,
        sourceId,
        reasons: [...new Set(reasons)],
        warnings,
      });
      // Una fila en cuarentena no crea bindings de subcategoría
      continue;
    }

    // Fila válida: registra su binding y queda marcada su UPC como vista
    if (bindings[subCategoryCode] === undefined) {
      bindings[subCategoryCode] = categoryCode;
    }
    if (UPC_RE.test(upcCode)) seenUpc.add(upcCode);

    rows.push({
      line: record.line,
      raw: record.raw,
      sourceId,
      upcDescription,
      upcCode,
      categoryCode,
      subCategoryCode,
      dateAdded: dateAdded as Date,
      updatedDate: updatedDate as Date,
      addedBy: trimmed.addedBy,
      modifiedBy: trimmed.modifiedBy,
      warnings,
    });
  }

  return { rows, quarantined };
}
