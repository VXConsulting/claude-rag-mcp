/**
 * Base error class for Dev Infrastructure
 */

export class DevFactoryError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = 'DevFactoryError';
  }
}
