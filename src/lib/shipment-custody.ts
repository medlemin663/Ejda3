export type ShipmentCustodyEventType = "handoff" | "delivered";

export interface ShipmentCustodyEvent {
  id: string;
  shipmentId: string;
  type: ShipmentCustodyEventType;
  fromPartyId: string;
  toPartyId: string;
  occurredAt: string;
}

export type ShipmentCustodyIssueCode =
  | "missing_initial_custodian"
  | "invalid_event"
  | "shipment_mismatch"
  | "duplicate_event"
  | "custodian_mismatch"
  | "same_custodian"
  | "invalid_timestamp"
  | "non_monotonic_timestamp"
  | "already_delivered";

export interface ShipmentCustodyIssue {
  code: ShipmentCustodyIssueCode;
  eventId?: string;
  message: string;
}

export interface ShipmentCustodyState {
  valid: boolean;
  currentCustodianId: string;
  delivered: boolean;
  lastOccurredAt: string | null;
  issues: ShipmentCustodyIssue[];
}

/**
 * Replays the custody ledger without mutating it. The first event must be
 * handed off by the initial custodian; subsequent events must be made by
 * the current custodian. This is a domain validation helper, not persistence,
 * identity verification, or proof that a physical handoff occurred.
 */
export function validateShipmentCustodyChain(
  shipmentId: string,
  initialCustodianId: string,
  events: readonly ShipmentCustodyEvent[],
): ShipmentCustodyState {
  const issues: ShipmentCustodyIssue[] = [];
  let currentCustodianId = initialCustodianId;
  let lastTimestamp = Number.NEGATIVE_INFINITY;
  let lastOccurredAt: string | null = null;
  let delivered = false;
  const seenIds = new Set<string>();

  if (!initialCustodianId.trim()) {
    issues.push({
      code: "missing_initial_custodian",
      message: "يجب تحديد الجهة التي تسلمت الشحنة أولاً.",
    });
  }

  for (const event of events) {
    const add = (code: ShipmentCustodyIssueCode, message: string) =>
      issues.push({ code, eventId: event.id, message });

    if (
      !event.id.trim() ||
      !event.shipmentId.trim() ||
      !event.fromPartyId.trim() ||
      !event.toPartyId.trim()
    ) {
      add("invalid_event", "بيانات سجل التسليم غير مكتملة.");
      continue;
    }
    if (event.shipmentId !== shipmentId) {
      add("shipment_mismatch", "سجل التسليم لا يخص هذه الشحنة.");
      continue;
    }
    if (seenIds.has(event.id)) {
      add("duplicate_event", "معرّف سجل التسليم مكرر.");
      continue;
    }
    seenIds.add(event.id);

    const timestamp = Date.parse(event.occurredAt);
    if (!event.occurredAt || !Number.isFinite(timestamp)) {
      add("invalid_timestamp", "وقت التسليم غير صالح.");
      continue;
    }
    if (timestamp < lastTimestamp) {
      add("non_monotonic_timestamp", "وقت التسليم أسبق من السجل السابق.");
      continue;
    }
    if (delivered) {
      add("already_delivered", "لا يمكن إضافة حركة بعد إثبات التسليم النهائي.");
      continue;
    }
    if (event.fromPartyId !== currentCustodianId) {
      add("custodian_mismatch", "الجهة المسلّمة لا تطابق الحائز الحالي للشحنة.");
      continue;
    }
    if (event.fromPartyId === event.toPartyId) {
      add("same_custodian", "لا يمكن تسجيل تسليم إلى الجهة نفسها.");
      continue;
    }

    currentCustodianId = event.toPartyId;
    lastTimestamp = timestamp;
    lastOccurredAt = event.occurredAt;
    delivered = event.type === "delivered";
  }

  return {
    valid: issues.length === 0,
    currentCustodianId,
    delivered,
    lastOccurredAt,
    issues,
  };
}
