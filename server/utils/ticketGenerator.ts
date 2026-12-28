import { sql } from 'drizzle-orm';
import { AppDatabase } from '../db/index.ts';
import { ticketSequences } from '../db/schema.ts';

type DbExecutor = Pick<AppDatabase, 'insert'>;

/**
 * [PB-06] & [IMP-11] Generator nomor tiket permohonan unik dan berurutan per tahun.
 * Menggunakan operasi atomik PostgreSQL `INSERT ... ON CONFLICT DO UPDATE ... RETURNING`
 * di dalam transaksi agar bebas dari race condition / duplikasi tiket ([NFR-03]).
 *
 * Format hasil: `UISI-YYYY-NNNN` (contoh: `UISI-2026-0001`).
 */
export async function generateUniqueTicketNumber(
  executor: DbExecutor,
  now: Date = new Date()
): Promise<string> {
  const year = now.getFullYear();

  const [row] = await executor
    .insert(ticketSequences)
    .values({
      year,
      lastNumber: 1,
    })
    .onConflictDoUpdate({
      target: ticketSequences.year,
      set: {
        lastNumber: sql`${ticketSequences.lastNumber} + 1`,
      },
    })
    .returning({
      lastNumber: ticketSequences.lastNumber,
    });

  const seq = row?.lastNumber ?? 1;
  return `UISI-${year}-${String(seq).padStart(4, '0')}`;
}
