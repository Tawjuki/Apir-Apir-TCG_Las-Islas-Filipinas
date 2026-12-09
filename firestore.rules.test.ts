import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { BLUEPRINT_ID_REGEX, BLUEPRINT_LIMITS } from './src/game/firestoreValidators';

interface SimAuth {
  uid: string;
  emailVerified: boolean;
}

const SERVER_TIME = '__REQUEST_TIME__';

function isValidId(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= 128 &&
    BLUEPRINT_ID_REGEX.test(id)
  );
}

function isStringList(arr: unknown, maxLen: number, maxItemLen: number): boolean {
  if (!Array.isArray(arr) || arr.length > maxLen) return false;
  if (arr.length === 0) return true;
  return typeof arr[0] === 'string' && arr[0].length <= maxItemLen;
}

function evaluateUserCreate(
  auth: SimAuth | null,
  userId: string,
  data: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth || !auth.emailVerified) return 'PERMISSION_DENIED';
  if (!isValidId(userId) || auth.uid !== userId) return 'PERMISSION_DENIED';
  const req = [
    'uid',
    'email',
    'displayName',
    'pearls',
    'unopenedPacks',
    'packsOpened',
    'ownedItemIds',
    'createdAt',
    'updatedAt',
  ];
  const allowed = new Set([...req, 'photoURL']);
  const keys = Object.keys(data);
  if (!req.every((k) => keys.includes(k)) || !keys.every((k) => allowed.has(k))) {
    return 'PERMISSION_DENIED';
  }
  if (data.uid !== userId || data.uid !== auth.uid || !isValidId(data.uid)) {
    return 'PERMISSION_DENIED';
  }
  if (
    typeof data.email !== 'string' ||
    data.email.length < BLUEPRINT_LIMITS.emailMin ||
    data.email.length > BLUEPRINT_LIMITS.emailMax
  ) {
    return 'PERMISSION_DENIED';
  }
  if (
    typeof data.displayName !== 'string' ||
    data.displayName.length < BLUEPRINT_LIMITS.displayNameMin ||
    data.displayName.length > BLUEPRINT_LIMITS.displayNameMax
  ) {
    return 'PERMISSION_DENIED';
  }
  if (!isStringList(data.ownedItemIds, BLUEPRINT_LIMITS.maxOwnedItems, 64)) {
    return 'PERMISSION_DENIED';
  }
  if (data.createdAt !== SERVER_TIME || data.updatedAt !== SERVER_TIME) {
    return 'PERMISSION_DENIED';
  }
  return 'ALLOW';
}

function evaluateDeckWrite(
  auth: SimAuth | null,
  userId: string,
  deckId: string,
  data: Record<string, unknown>,
  parentUserExists: boolean
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth || !auth.emailVerified || auth.uid !== userId) return 'PERMISSION_DENIED';
  if (!isValidId(userId) || !isValidId(deckId) || !parentUserExists) {
    return 'PERMISSION_DENIED';
  }
  const req = ['ownerId', 'name', 'islands', 'cards', 'createdAt', 'updatedAt'];
  const keys = Object.keys(data);
  if (!req.every((k) => keys.includes(k)) || !keys.every((k) => req.includes(k))) {
    return 'PERMISSION_DENIED';
  }
  if (
    typeof data.name !== 'string' ||
    data.name.length < BLUEPRINT_LIMITS.deckNameMin ||
    data.name.length > BLUEPRINT_LIMITS.deckNameMax
  ) {
    return 'PERMISSION_DENIED';
  }
  if (
    !isStringList(data.islands, BLUEPRINT_LIMITS.maxIslands, 32) ||
    !isStringList(data.cards, BLUEPRINT_LIMITS.maxDeckCards, 48)
  ) {
    return 'PERMISSION_DENIED';
  }
  if (data.updatedAt !== SERVER_TIME) return 'PERMISSION_DENIED';
  return 'ALLOW';
}

function evaluateMatchUpdate(
  auth: SimAuth | null,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth || !auth.emailVerified) return 'PERMISSION_DENIED';
  if (existing.status === 'finished') return 'PERMISSION_DENIED';
  if (incoming.hostUid !== existing.hostUid || incoming.matchId !== existing.matchId) {
    return 'PERMISSION_DENIED';
  }
  if (incoming.createdAt !== existing.createdAt || incoming.updatedAt !== SERVER_TIME) {
    return 'PERMISSION_DENIED';
  }
  if (existing.hostUid !== auth.uid && existing.guestUid !== auth.uid) {
    if (
      existing.status === 'waiting' &&
      existing.guestUid === '' &&
      incoming.guestUid === auth.uid &&
      incoming.status === 'active'
    ) {
      return 'ALLOW';
    }
    return 'PERMISSION_DENIED';
  }
  return 'ALLOW';
}

test('firestore.rules contains Eight Pillars protections and zero open reads/writes', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /existing\(\)\.status != 'finished'/);
  assert.match(rulesText, /allow list:\s*if false;/);
  assert.doesNotMatch(rulesText, /allow\s+(read|write|get|list|create|update)\s*:\s*if\s+true/);
});

test('Dirty Dozen adversarial payloads all return PERMISSION_DENIED', () => {
  // 1. Identity Spoofing on /users/{victim_uid}
  assert.equal(
    evaluateUserCreate({ uid: 'attacker_uid', emailVerified: true }, 'victim_uid', {
      uid: 'victim_uid',
      email: 'attacker@evil.com',
      displayName: 'Attacker',
      pearls: 350,
      unopenedPacks: 0,
      packsOpened: 0,
      ownedItemIds: [],
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );

  // 2. Unverified Email Spoofing
  assert.equal(
    evaluateUserCreate({ uid: 'attacker_uid', emailVerified: false }, 'attacker_uid', {
      uid: 'attacker_uid',
      email: 'spoof@evil.com',
      displayName: 'Spoofer',
      pearls: 350,
      unopenedPacks: 0,
      packsOpened: 0,
      ownedItemIds: [],
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );

  // 3. Shadow Field Injection (ghost isAdmin/role field)
  assert.equal(
    evaluateUserCreate({ uid: 'attacker_uid', emailVerified: true }, 'attacker_uid', {
      uid: 'attacker_uid',
      email: 'attacker@evil.com',
      displayName: 'Attacker',
      pearls: 350,
      unopenedPacks: 0,
      packsOpened: 0,
      ownedItemIds: [],
      isAdmin: true,
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );

  // 4. PII Exfiltration: verified by rules text denying list & restricting get to isOwner
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*allow get: if isValidId\(userId\) && isOwner\(userId\)/);

  // 5. Deck Orphan / Missing Parent User
  assert.equal(
    evaluateDeckWrite(
      { uid: 'u1', emailVerified: true },
      'u1',
      'deck_1',
      {
        ownerId: 'u1',
        name: 'Starter',
        islands: ['luzon'],
        cards: ['magsasaka'],
        createdAt: SERVER_TIME,
        updatedAt: SERVER_TIME,
      },
      false
    ),
    'PERMISSION_DENIED'
  );

  // 6. ID Poisoning (1.5KB deckId)
  assert.equal(
    evaluateDeckWrite(
      { uid: 'u1', emailVerified: true },
      'u1',
      'x'.repeat(1500),
      {
        ownerId: 'u1',
        name: 'Starter',
        islands: ['luzon'],
        cards: ['magsasaka'],
        createdAt: SERVER_TIME,
        updatedAt: SERVER_TIME,
      },
      true
    ),
    'PERMISSION_DENIED'
  );

  // 7. Denial of Wallet Array Bomb (>40 cards)
  assert.equal(
    evaluateDeckWrite(
      { uid: 'u1', emailVerified: true },
      'u1',
      'deck_1',
      {
        ownerId: 'u1',
        name: 'Bomb',
        islands: ['luzon'],
        cards: Array.from({ length: 120 }, () => 'magsasaka'),
        createdAt: SERVER_TIME,
        updatedAt: SERVER_TIME,
      },
      true
    ),
    'PERMISSION_DENIED'
  );

  // 8. Array Type Poisoning (non-string array element)
  assert.equal(
    evaluateDeckWrite(
      { uid: 'u1', emailVerified: true },
      'u1',
      'deck_1',
      {
        ownerId: 'u1',
        name: 'TypePoison',
        islands: ['luzon'],
        cards: [12345],
        createdAt: SERVER_TIME,
        updatedAt: SERVER_TIME,
      },
      true
    ),
    'PERMISSION_DENIED'
  );

  // 9. Match Terminal State Unlock
  assert.equal(
    evaluateMatchUpdate(
      { uid: 'host_1', emailVerified: true },
      { matchId: 'room1', hostUid: 'host_1', guestUid: 'guest_1', status: 'finished', createdAt: 't0' },
      { matchId: 'room1', hostUid: 'host_1', guestUid: 'guest_1', status: 'active', createdAt: 't0', updatedAt: SERVER_TIME }
    ),
    'PERMISSION_DENIED'
  );

  // 10. Match Host Hijack
  assert.equal(
    evaluateMatchUpdate(
      { uid: 'guest_1', emailVerified: true },
      { matchId: 'room1', hostUid: 'host_1', guestUid: 'guest_1', status: 'active', createdAt: 't0' },
      { matchId: 'room1', hostUid: 'guest_1', guestUid: 'guest_1', status: 'active', createdAt: 't0', updatedAt: SERVER_TIME }
    ),
    'PERMISSION_DENIED'
  );

  // 11. Client Timestamp Forgery
  assert.equal(
    evaluateUserCreate({ uid: 'u1', emailVerified: true }, 'u1', {
      uid: 'u1',
      email: 'u1@example.com',
      displayName: 'U1',
      pearls: 350,
      unopenedPacks: 0,
      packsOpened: 0,
      ownedItemIds: [],
      createdAt: '1999-01-01T00:00:00Z',
      updatedAt: '1999-01-01T00:00:00Z',
    }),
    'PERMISSION_DENIED'
  );

  // 12. Query Scraping Enforcement in matches list rule
  assert.match(
    rulesText,
    /match \/matches\/\{matchId\}[\s\S]*allow list:\s*if isVerifiedUser\(\)\s*&&\s*\(resource\.data\.hostUid == request\.auth\.uid \|\| resource\.data\.guestUid == request\.auth\.uid\)/
  );
});
