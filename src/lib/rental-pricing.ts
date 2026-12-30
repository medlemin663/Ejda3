export type RentalEstimate = {
  billableDays: number;
  dailyRateMru: number;
  rentalSubtotalMru: number;
  depositMru: number;
};

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Estimates rental charges using the UI's published rule: every started day
 * is billed as a full day. The deposit remains separate from rental charges.
 * This is display-only; the database booking function remains authoritative.
 */
export function calculateRentalEstimate(
  startsAt: string,
  endsAt: string,
  dailyRateMru: number,
  depositMru = 0,
): RentalEstimate | null {
  if (!startsAt.trim() || !endsAt.trim()) return null;
  if (
    !Number.isFinite(dailyRateMru) ||
    dailyRateMru < 0 ||
    !Number.isFinite(depositMru) ||
    depositMru < 0
  ) {
    return null;
  }

  const startTime = Date.parse(startsAt);
  const endTime = Date.parse(endsAt);
  if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime <= startTime) {
    return null;
  }

  const billableDays = Math.ceil((endTime - startTime) / MILLISECONDS_PER_DAY);
  const rentalSubtotalMru = Math.round((dailyRateMru * billableDays + Number.EPSILON) * 100) / 100;
  if (!Number.isSafeInteger(billableDays) || !Number.isFinite(rentalSubtotalMru)) return null;

  return {
    billableDays,
    dailyRateMru,
    rentalSubtotalMru,
    depositMru,
  };
}
