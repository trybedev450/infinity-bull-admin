// Display labels for stored enum values.
export const memberStatusLabel = { ACTIVE: "Active", INACTIVE: "Inactive", SUSPENDED: "Suspended" } as const;
export const activeStatusLabel = { ACTIVE: "Active", INACTIVE: "Inactive" } as const;
export const purchaseStatusLabel = {
  PENDING_CONFIRMATION: "Pending Confirmation",
  CONFIRMED: "Confirmed",
  CANCELLED: "Cancelled",
  ON_HOLD: "On Hold",
} as const;
export const entryStateLabel = { DRAFT: "Draft", OPEN: "Open", PAID: "Paid", ON_HOLD: "On Hold", CANCELLED: "Cancelled" } as const;
export const unitLabel = { DAYS: "days", WEEKS: "weeks", MONTHS: "months" } as const;
