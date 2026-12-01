import { getDatabasePool } from '@/server/db';
import type { RowDataPacket } from 'mysql2';

type ReservationContactRow = RowDataPacket & {
  email: string | null;
  phone: string | null;
  normalizedPhone: string | null;
};

export async function findReservationNotificationContact(reservationId: number): Promise<ReservationContactRow | null> {
  const [rows] = await getDatabasePool().execute<ReservationContactRow[]>(
    `SELECT c.email, c.phone, c.normalized_phone AS normalizedPhone
     FROM reservations r
     INNER JOIN customers c ON c.id = r.customer_id
     WHERE r.id = ? LIMIT 1`,
    [reservationId],
  );
  return rows[0] ?? null;
}
