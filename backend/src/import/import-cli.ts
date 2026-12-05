import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaClient } from '@prisma/client';
import { parseCsv } from './csv.util';
import { QuarantinedRow, validateRecords } from './validate';

/**
 * Importación inicial del CSV por COMANDO CLI (D-11: no hay POST /load).
 *
 * - Trazabilidad completa (D-06): 120 = 108 cargadas + 12 en cuarentena;
 *   nunca se descartan registros silenciosamente.
 * - Idempotente (HU-01-AC05): un archivo con el mismo SHA-256 ya importado
 *   no se vuelve a procesar; los productos existentes no se sobrescriben.
 * - Resumen reconciliado obligatorio: leídas = cargadas + cuarentena.
 *
 * Uso:  node dist/import/import-cli.js [ruta-al-csv]
 *        npm run import   (tras `npm run build`)
 */

const EXPECTED_REASONS: Record<string, number> = {};

async function main(): Promise<void> {
  const fileArg =
    process.argv[2] ?? path.join(process.cwd(), 'data', 'productos.csv');
  const absolutePath = path.resolve(fileArg);

  if (!fs.existsSync(absolutePath)) {
    console.error(`[import] No se encontró el archivo: ${absolutePath}`);
    process.exitCode = 1;
    return;
  }

  const text = fs.readFileSync(absolutePath, 'utf8');
  const sha256 = createHash('sha256').update(text).digest('hex');
  const records = parseCsv(text);
  if (records.length < 2) {
    console.error('[import] El archivo no tiene filas de datos.');
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient();

  try {
    // Idempotencia: mismo archivo (SHA-256) ya importado → no reprocesar
    const previous = await prisma.importBatch.findFirst({
      where: { Sha256: sha256, Status: 'COMPLETED' },
      orderBy: { id: 'desc' },
    });
    if (previous) {
      const products = await prisma.product.count();
      console.log(`[import] El archivo ya fue importado (lote #${previous.id}, ${sha256.slice(0, 12)}…).`);
      console.log(`[import] No se procesa de nuevo. Productos en BD: ${products}.`);
      return;
    }

    const existingSubcategories = await prisma.subcategory.findMany();
    const bindings = Object.fromEntries(
      existingSubcategories.map((s) => [s.SubCategoryCode, s.CategoryCode]),
    );

    const { rows, quarantined } = validateRecords(records, bindings);
    const totalRead = rows.length + quarantined.length;
    const dataRecords = records.length - 1;

    const startedAt = new Date();
    let inserted = 0;
    let alreadyLoaded = 0;

    await prisma.$transaction(async (tx) => {
      for (const row of rows) {
        await tx.category.upsert({
          where: { CategoryCode: row.categoryCode },
          update: {},
          create: { CategoryCode: row.categoryCode },
        });
        await tx.subcategory.upsert({
          where: { SubCategoryCode: row.subCategoryCode },
          update: { CategoryCode: row.categoryCode },
          create: {
            SubCategoryCode: row.subCategoryCode,
            CategoryCode: row.categoryCode,
          },
        });

        const existing = await tx.product.findUnique({
          where: { UpcCode: row.upcCode },
        });
        if (existing) {
          alreadyLoaded++;
          continue;
        }

        await tx.product.create({
          data: {
            SourceId: row.sourceId,
            UpcDescription: row.upcDescription,
            UpcCode: row.upcCode,
            SubCategoryCode: row.subCategoryCode,
            DateAdded: row.dateAdded,
            UpdatedDate: row.updatedDate,
            AddedBy: row.addedBy,
            ModifiedBy: row.modifiedBy,
          },
        });
        inserted++;
      }

      await tx.importBatch.create({
        data: {
          FileName: path.basename(absolutePath),
          Sha256: sha256,
          TotalRead: totalRead,
          TotalLoaded: rows.length,
          TotalQuarantine: quarantined.length,
          StartedAt: startedAt,
          FinishedAt: new Date(),
          Status: 'COMPLETED',
          quarantine: {
            create: quarantined.map((row) => ({
              LineNumber: row.line,
              SourceId: row.sourceId,
              RawLine: row.raw,
              Reasons: row.reasons.join(','),
              Warnings: row.warnings.length > 0 ? row.warnings.join(',') : null,
            })),
          },
        },
      });
    });

    printSummary({
      file: absolutePath,
      sha256,
      dataRecords,
      totalRead,
      rows,
      quarantined,
      inserted,
      alreadyLoaded,
      prisma,
    });

    if (totalRead !== dataRecords) {
      console.error(
        `[import] ERROR de reconciliación: leídas (${totalRead}) ≠ filas de datos (${dataRecords}).`,
      );
      process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
}

async function printSummary(context: {
  file: string;
  sha256: string;
  dataRecords: number;
  totalRead: number;
  rows: ReturnType<typeof validateRecords>['rows'];
  quarantined: QuarantinedRow[];
  inserted: number;
  alreadyLoaded: number;
  prisma: PrismaClient;
}): Promise<void> {
  const { file, sha256, dataRecords, totalRead, rows, quarantined } = context;

  console.log('');
  console.log('========== RESUMEN DE IMPORTACIÓN ==========');
  console.log(`Archivo:   ${file}`);
  console.log(`SHA-256:   ${sha256}`);
  console.log('');
  console.log(
    `Leídas: ${totalRead}  =  Cargadas: ${rows.length}  +  En cuarentena: ${quarantined.length}   (filas de datos en el archivo: ${dataRecords})`,
  );

  const byReason = new Map<string, number>();
  for (const row of quarantined) {
    for (const reason of row.reasons) {
      byReason.set(reason, (byReason.get(reason) ?? 0) + 1);
    }
  }
  console.log('');
  console.log('Cuarentena por motivo:');
  for (const [reason, count] of [...byReason.entries()].sort()) {
    console.log(`  - ${reason}: ${count}`);
  }
  console.log('Líneas en cuarentena:');
  for (const row of quarantined) {
    console.log(`  - línea ${row.line}: ${row.reasons.join(', ')}`);
  }

  const warned = rows.filter((row) => row.warnings.length > 0);
  console.log('');
  console.log(
    `Cargadas con warnings: ${warned.length}` +
      (warned.length > 0
        ? ` → líneas ${warned.map((r) => `${r.line} (${r.warnings.join('+')})`).join(', ')}`
        : ''),
  );

  const [products, categories, subcategories] = await Promise.all([
    context.prisma.product.count(),
    context.prisma.category.count(),
    context.prisma.subcategory.count(),
  ]);
  console.log('');
  console.log(
    `Insertadas nuevas: ${context.inserted} · Ya cargadas previamente: ${context.alreadyLoaded}`,
  );
  console.log(
    `Totales en BD: productos=${products}, categorías=${categories}, subcategorías=${subcategories}`,
  );
  console.log('============================================');
}

void main().catch((error: unknown) => {
  console.error('[import] Error fatal:', error);
  process.exitCode = 1;
});
