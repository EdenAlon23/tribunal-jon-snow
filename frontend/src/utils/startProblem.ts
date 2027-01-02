/** Whether an answer with this status, or none at all, leaves open if the trial was started. */
export const startIsUncertain = (status: number | null) => status === null || status >= 500;

/** Whether a trial may be running now that the page did not know of when it was opened. */
export const mayBeRunning = (status: number | null) => startIsUncertain(status) || status === 409 || status === 429;

/** A header can carry only these characters. A code typed on a Hebrew keyboard, for example, cannot be sent at all. */
export const isSendableCode = (code: string) => /^[\x20-\x7e]+$/.test(code);
export const unsendableCode = 'The access code is not right. It has characters that no code has. Check the language of your keyboard and try again.';

function roughly(seconds: number | null): string {
  if (seconds === null) return 'later';
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return minutes <= 1 ? 'in about a minute' : `in about ${minutes} minutes`;
  const hours = Math.round(minutes / 60);
  return hours === 1 ? 'in about an hour' : `in about ${hours} hours`;
}

/** The titles by which the contract tells the two limits apart. */
const dayIsOver = 'No more trials can start today.';
const tooManyWrongCodes = 'Too many wrong access codes from this address. Try again later.';
const dayProblem = 'The live trials of today are used up. New ones can start after midnight UTC. The recorded trials below play meanwhile.';

function limitProblem(title: string, retryAfterSeconds: number | null): string {
  const when = roughly(retryAfterSeconds);
  if (title === dayIsOver) return dayProblem;
  if (title === tooManyWrongCodes) return `Too many wrong codes were sent from here. Try again ${when}.`;
  return `Nothing can be started now. Either the live trials of today are used up, or too many wrong codes were sent. Try again ${when}.`;
}

/** What went wrong when a trial was asked for with the access code, and what to do about it. */
export function startProblem(status: number | null, title = '', retryAfterSeconds: number | null = null): string {
  if (startIsUncertain(status)) return 'The server gave no clear answer, so the trial may have started. Look for it in the list below before you try again.';
  switch (status) {
    case 400: return 'This panel cannot run on the server right now. Choose another panel.';
    case 401: return 'The access code is not right. Check it and try again.';
    case 409: return 'Another trial is running, and only one runs at a time. Try again when it has finished.';
    case 413: return 'The server refused the request because it is too large. No trial was started.';
    case 429: return limitProblem(title, retryAfterSeconds);
    default: return 'The server refused to start the trial. Try again in a minute.';
  }
}

/** The same for the button that needs no code and leaves nothing to choose. */
export function openStartProblem(status: number | null, title = '', retryAfterSeconds: number | null = null): string {
  switch (status) {
    case 400: return 'The free models cannot be reached from the server right now. Try again later. The recorded trials below play meanwhile.';
    case 401: return 'The server did not start the trial. Open this page again and try once more.';
    case 429: return title === dayIsOver ? dayProblem : `The server takes no new trial right now. Try again ${roughly(retryAfterSeconds)}. The recorded trials below play meanwhile.`;
    default: return startProblem(status);
  }
}
