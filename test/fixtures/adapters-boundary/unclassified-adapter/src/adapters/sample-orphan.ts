// An adapter of the fixture whose name follows no group class of the boundary (issue #779): it
// matches neither the presentation nor the data pattern of `.dependency-cruiser.cjs`, and it
// declares no role of neither group. It imports nothing, so no dependency rule could ever see
// it; only the classification gate of `test/gates/adapters-boundary-gate.test.ts` rejects it.
// This fixture holds no tsconfig: the classification reads file names, not imports.
export const marker = 'an adapter that no group class knows';
