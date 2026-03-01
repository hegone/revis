/**
 * Represents a normalized repository-layer failure.
 */
export class RepositoryError extends Error {
  code: string;
  dbCode?: string;
  details?: Record<string, unknown>;

  constructor(
    code: string,
    message: string,
    dbCode?: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "RepositoryError";
    this.code = code;
    this.dbCode = dbCode;
    this.details = details;
  }
}

