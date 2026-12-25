/** The browser's IANA timezone, so streaks and quests reset at local midnight. */
export const browserTimezone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
};
