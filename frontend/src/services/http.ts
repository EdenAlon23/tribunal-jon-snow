export class HttpError extends Error {
  readonly status: number;
  /** What the server asked for in Retry-After, when it did. */
  readonly retryAfterSeconds: number | null;
  constructor(status: number, detail: string, retryAfterSeconds: number | null = null) {
    super(detail);
    this.name = 'HttpError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** The request never got an answer: the network, a sleeping server, or a timeout. */
export class UnreachableError extends Error {
  constructor() {
    super('The server did not answer.');
    this.name = 'UnreachableError';
  }
}

export async function requestJson<T>(url: string, init: RequestInit = {}, timeoutMs = 20_000): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    throw new UnreachableError();
  }
  if (!response.ok) throw new HttpError(response.status, await problemDetail(response), seconds(response.headers.get('Retry-After')));
  try {
    return (await response.json()) as T;
  } catch {
    // A static host may answer a missing file with the site's own page and status 200.
    throw new HttpError(404, 'Not found.');
  }
}

/** The header may also hold a date. This server sends seconds. */
const seconds = (header: string | null) => (header !== null && /^\d+$/.test(header) ? Number(header) : null);

async function problemDetail(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown; title?: unknown };
    if (typeof body.detail === 'string') return body.detail;
    if (typeof body.title === 'string') return body.title;
  } catch {
    // Not a problem document. The status says enough.
  }
  return `The server answered with status ${response.status}.`;
}
