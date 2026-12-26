// The gate keeps no list of guests: a pass is signed by whoever invites and is
// valid on its own. Its history does say which guests it let in, so the overview
// counts the different guests of the gate's current day.
const PAGES = 10;

export async function managerGuestsToday({ read, clock }) {
  if (clock?.set !== true || !Number.isSafeInteger(clock.utc) || !Number.isInteger(clock.tz)) return null;
  const dayKey = new Date((clock.utc + clock.tz * 60) * 1000).toISOString().slice(0, 10);
  const guests = new Set();
  let cursor = null;
  for (let page = 0; page < PAGES; page++) {
    let data;
    try {
      data = await read({ dayKey, filter: { pr: [3], res: [0] }, page: { limit: 20, cursor } });
    } catch (error) {
      // A day without records has no file on the gate.
      if ((error?.code ?? error?.message) === "NOT_FOUND" && page === 0) return { count: 0, more: false };
      throw error;
    }
    if (!Array.isArray(data?.items)) return null;
    // Guest name and the phone of the person who invited.
    for (const row of data.items) if (row[7] === 3 && row[8] === 0) guests.add(`${row[13]}|${row[14]}`);
    cursor = data.page?.nextCursor ?? null;
    if (!cursor) return { count: guests.size, more: false };
  }
  return { count: guests.size, more: true };
}
