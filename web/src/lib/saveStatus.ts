export type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

export const saveMessages: Record<Exclude<SaveStatus, 'idle'>, string> = {
  saving: 'Saving to your history… (the server can take up to 30 seconds to wake up)',
  saved: 'Saved to your history.',
  failed: "Couldn't reach the server, so this result wasn't saved to your history.",
};
