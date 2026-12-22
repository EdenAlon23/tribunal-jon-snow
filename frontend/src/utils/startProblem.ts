/** What went wrong when a trial was asked for, and what to do about it. */
export function startProblem(status: number | null): string {
  switch (status) {
    case 400: return 'This panel cannot run on the server right now. Choose another panel.';
    case 401: return 'The access code is not right. Check it and try again.';
    case 409: return 'Another trial is running. Wait until it has finished, then start yours.';
    case 429: return 'The limit for today or for wrong codes has been reached. Try again later.';
    case null: return 'The server did not answer, so no trial was started. Try again in a minute.';
    default: return 'The server could not start the trial. Try again in a minute.';
  }
}
