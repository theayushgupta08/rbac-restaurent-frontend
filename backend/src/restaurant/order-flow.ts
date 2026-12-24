import { DiningOrderStatus as Status, StaffRole as Role } from '@prisma/client';

const KITCHEN = [Role.OWNER_ADMIN, Role.KITCHEN];
const SERVERS = [Role.OWNER_ADMIN, Role.WAITER];

/** Who may move an order from one status to another. */
const TRANSITIONS: Partial<Record<Status, Partial<Record<Status, Role[]>>>> = {
  PENDING_APPROVAL: { ACCEPTED: KITCHEN, REJECTED: KITCHEN },
  ACCEPTED: { PREPARING: KITCHEN, CANCELLED: KITCHEN },
  PREPARING: { READY: KITCHEN, CANCELLED: KITCHEN },
  READY: { SERVED: SERVERS, CANCELLED: [Role.OWNER_ADMIN] },
  // Lets an owner take a returned dish off an open bill.
  SERVED: { CANCELLED: [Role.OWNER_ADMIN] },
};

export function transitionRoles(from: Status, to: Status): Role[] {
  return TRANSITIONS[from]?.[to] ?? [];
}

export const isUnfinished = (status: Status) =>
  status === Status.PENDING_APPROVAL ||
  status === Status.ACCEPTED ||
  status === Status.PREPARING ||
  status === Status.READY;
