export interface ValidationIssue { field: string; message: string }

export class ValidationError extends Error {
  constructor(public readonly issues: ValidationIssue[]) {
    super(`Validation failed: ${issues.map((i) => `${i.field}: ${i.message}`).join('; ')}`);
    this.name = 'ValidationError';
  }
}
export class DuplicateIdError extends Error {
  constructor(id: string) { super(`Duplicate id: ${id}`); this.name = 'DuplicateIdError'; }
}
export class NotFoundError extends Error {
  constructor(what: string) { super(`Not found: ${what}`); this.name = 'NotFoundError'; }
}
export class RegistryError extends Error {
  constructor(msg: string) { super(msg); this.name = 'RegistryError'; }
}
/** The server refused the operation for the current user (RLS / role). */
export class PermissionError extends Error {
  constructor(msg = 'Permission denied') { super(msg); this.name = 'PermissionError'; }
}
