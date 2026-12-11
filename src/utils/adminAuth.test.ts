import test from 'node:test';
import assert from 'node:assert/strict';
import { isPrimaryAdminUser, PRIMARY_ADMIN_EMAIL } from './adminAuth';

test('Only verified primary admin account u8t5u7i9@gmail.com is authorized for Admin role', () => {
  assert.equal(PRIMARY_ADMIN_EMAIL, 'u8t5u7i9@gmail.com');

  assert.equal(
    isPrimaryAdminUser({ email: 'u8t5u7i9@gmail.com', emailVerified: true }),
    true,
  );
  assert.equal(
    isPrimaryAdminUser({ email: ' U8T5U7I9@GMAIL.COM ', emailVerified: true }),
    true,
  );

  // Unverified spoof attempt must be denied
  assert.equal(
    isPrimaryAdminUser({ email: 'u8t5u7i9@gmail.com', emailVerified: false }),
    false,
  );

  // Any other account must be denied
  assert.equal(
    isPrimaryAdminUser({ email: 'secondary-user@gmail.com', emailVerified: true }),
    false,
  );
  assert.equal(
    isPrimaryAdminUser({ email: 'partner@gmail.com', emailVerified: true }),
    false,
  );
  assert.equal(isPrimaryAdminUser(null), false);
  assert.equal(isPrimaryAdminUser(undefined), false);
});
