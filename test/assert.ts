/**
 * Narrowing assertion for tests: throws if the value is null/undefined and
 * tells TypeScript the value is non-nullable past this point. Lets tests index
 * into arrays (noUncheckedIndexedAccess) without a forbidden non-null assertion.
 */
export function assertDefined<T>(value: T, message?: string): asserts value is NonNullable<T> {
  if (value === null || value === undefined) {
    throw new Error(message ?? 'Expected value to be defined');
  }
}
