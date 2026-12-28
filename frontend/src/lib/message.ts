/** What to tell the person when something failed. */
export const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");
