import { Prisma } from '@prisma/client';
import crypto from 'crypto';

export type DocumentPrefix = 'INV' | 'TXN' | 'REC' | 'REF' | 'EMP' | 'SAL' | 'MEM';

/**
 * Atomically allocates the next sequential document number for a gym & year
 * inside an active Prisma transaction, preventing race conditions under concurrency.
 */
export async function generateNextDocumentNumber(
  tx: Prisma.TransactionClient,
  gymId: string,
  docType: DocumentPrefix,
  year: number = new Date().getFullYear()
): Promise<string> {
  // Fast path: 1-query atomic increment if sequence row already exists
  const updated = await tx.$queryRaw<Array<{ last_value: number }>>`
    UPDATE document_sequences
    SET last_value = last_value + 1, updated_at = NOW()
    WHERE gym_id = ${gymId}::uuid AND doc_type = ${docType} AND year = ${year}
    RETURNING last_value
  `;

  if (updated.length > 0) {
    return `${docType}-${year}-${String(updated[0].last_value).padStart(4, '0')}`;
  }

  // Initialization path (first document of this type/year for this gym)
  let baseline = 0;
  if (docType === 'REC' || docType === 'TXN') {
    baseline = await tx.payment.count({ where: { gymId } });
  } else if (docType === 'INV') {
    baseline = await tx.invoice.count({ where: { gymId } });
  } else if (docType === 'REF') {
    baseline = await tx.refund.count({ where: { gymId } });
  } else if (docType === 'EMP') {
    baseline = await tx.staff.count({ where: { gymId } });
  } else if (docType === 'SAL') {
    baseline = await tx.staffSalaryPayment.count({ where: { gymId } });
  } else if (docType === 'MEM') {
    baseline = await tx.member.count({ where: { gymId } });
  }

  const inserted = await tx.$queryRaw<Array<{ last_value: number }>>`
    INSERT INTO document_sequences (id, gym_id, doc_type, year, last_value, updated_at)
    VALUES (${crypto.randomUUID()}::uuid, ${gymId}::uuid, ${docType}, ${year}, ${baseline + 1}, NOW())
    ON CONFLICT (gym_id, doc_type, year)
    DO UPDATE SET
      last_value = GREATEST(document_sequences.last_value, ${baseline}) + 1,
      updated_at = NOW()
    RETURNING last_value
  `;

  const seqNum = inserted[0]?.last_value ?? baseline + 1;
  return `${docType}-${year}-${String(seqNum).padStart(4, '0')}`;
}
