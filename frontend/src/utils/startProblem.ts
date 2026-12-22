/** Whether an answer with this status, or none at all, leaves open if the trial was started. */
export const startIsUncertain = (status: number | null) => status === null || status >= 500;

/** A header can carry only these characters. A code typed on a Hebrew keyboard, for example, cannot be sent at all. */
export const isSendableCode = (code: string) => /^[\x20-\x7e]+$/.test(code);
export const unsendableCode = 'The access code is not right. It has characters that no code has. Check the language of your keyboard and try again.';

/** What went wrong when a trial was asked for, and what to do about it. */
export function startProblem(status: number | null): string {
  if (startIsUncertain(status)) return 'The server gave no clear answer, so the trial may have started. Look for it in the list above before you try again.';
  switch (status) {
    case 400: return 'This panel cannot run on the server right now. Choose another panel.';
    case 401: return 'The access code is not right. Check it and try again.';
    case 409: return 'Another trial is running. Wait until it has finished, then start yours.';
    case 413: return 'The server refused the request because it is too large. No trial was started.';
    case 429: return 'The limit for today or for wrong codes has been reached. Try again later.';
    default: return 'The server refused to start the trial. Try again in a minute.';
  }
}
