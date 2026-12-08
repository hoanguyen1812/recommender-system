export class PreviewError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "PreviewError";
  }
}

export function notFound(message: string): PreviewError {
  return new PreviewError(404, "not_found", message);
}

export function unprocessable(code: string, message: string): PreviewError {
  return new PreviewError(422, code, message);
}
