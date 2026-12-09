// The shared helper of the fixture, as `delivered.ts` is in the real layer: both groups read it.
export const onlyValue = <T>(value: T): T => value;
