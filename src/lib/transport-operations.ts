export const tripStatusLabels = {
  scheduled: "مجدولة",
  boarding: "صعود الركاب",
  departed: "انطلقت",
  completed: "مكتملة",
  cancelled: "ملغاة",
} as const;

export type TripStatus = keyof typeof tripStatusLabels;

const allowedTransitions: Record<TripStatus, readonly TripStatus[]> = {
  scheduled: ["boarding", "cancelled"],
  boarding: ["departed", "cancelled"],
  departed: ["completed"],
  completed: [],
  cancelled: [],
};

export function canTransitionTripStatus(current: TripStatus, next: TripStatus): boolean {
  return allowedTransitions[current].includes(next);
}

export function getAllowedTripStatusTransitions(current: TripStatus): readonly TripStatus[] {
  return allowedTransitions[current];
}
