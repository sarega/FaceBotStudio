import type { AppDatabase, RegistrationStatus } from "../db/types";

type RosterPage = {
  eventId: string;
  search: string;
  pageSize: number;
  offset: number;
  sortBy: "name" | "timestamp";
  sortDirection: "asc" | "desc";
  status?: RegistrationStatus;
};

export async function loadRegistrationRosterPage(
  db: Pick<AppDatabase, "getRegistrationCountsByEvent" | "searchRegistrations">,
  { eventId, search, pageSize, offset, sortBy, sortDirection, status }: RosterPage,
) {
  const [countRows, rows] = await Promise.all([
    db.getRegistrationCountsByEvent(eventId),
    db.searchRegistrations({
      eventIds: [eventId],
      ...(search ? { query: search } : {}),
      limit: search ? Math.min(pageSize + 1, 200) : pageSize,
      offset,
      sortBy,
      sortDirection,
      status,
    }),
  ]);
  const counts = countRows[0] || { total: 0, registered: 0, cancelled: 0, checked_in: 0 };
  const items = search ? rows.slice(0, pageSize) : rows;
  const hasMore = search ? rows.length > pageSize : offset + items.length < counts.total;
  return { counts, items, hasMore };
}
