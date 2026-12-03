import type { Credentials } from '../../../src/application/ports/credentials';
import { Session } from '../../../src/application/ports/session';

// Sessions and credentials of the players of the tests (issue #495). An Object Mother builds
// data only. It knows no double.
const ADA_ID = '0b6f6a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const GRACE_ID = '7c1e2d3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';
const ADA = new Session('token-of-ada', ADA_ID);
const GRACE = new Session('token-of-grace', GRACE_ID);

export const SessionMother = {
  ada: (): Session => ADA,
  adaId: (): string => ADA_ID,
  grace: (): Session => GRACE,
  graceId: (): string => GRACE_ID,
  credentials: (): Credentials => ({ username: 'ada', password: 'correct horse battery' }),
};
