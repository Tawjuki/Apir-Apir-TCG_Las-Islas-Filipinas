# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants

1. **PII Isolation**: Private email addresses and currency balances in `/users/{userId}` may only be read and written by the verified owner (`request.auth.uid == userId`). Public badges in `/publicProfiles/{userId}` contain zero PII.
2. **Deck Ownership & Master Gate**: Every deck in `/users/{userId}/decks/{deckId}` must have `ownerId == userId == request.auth.uid`, an existing verified parent `/users/{userId}` document, bounded arrays (`islands.size() <= 5`, `cards.size() <= 40`), and valid IDs.
3. **Multiplayer Room Integrity & Terminal Locking**:
   - A `/matches/{matchId}` document cannot exist without an existing `/users/{hostUid}` document where `hostUid == request.auth.uid`.
   - `hostUid`, `matchId`, and `createdAt` are strictly immutable after creation.
   - Only a `waiting` match with empty `guestUid` can transition to `active` by a verified non-host user setting `guestUid == request.auth.uid`.
   - Once `status == 'finished'`, the match document is permanently locked against all further client updates.
4. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`.
5. **Verified Google Identities**: Standard writes require `request.auth != null && request.auth.token.email_verified == true`.
6. **Zero Blanket Reads / Query Enforcement**: No collection allows `list` for arbitrary signed-in users; `/matches` queries are strictly constrained to `resource.data.hostUid == request.auth.uid || resource.data.guestUid == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Collection / Operation | Malicious Payload Summary | Expected Result |
|---|---------------|------------------------|---------------------------|-----------------|
| 1 | **Identity Spoofing (Profile)** | `/users/victim_uid` (`create`) | `{ "uid": "victim_uid", "email": "attacker@evil.com", ... }` as `attacker_uid` | `PERMISSION_DENIED` |
| 2 | **Unverified Email Spoof** | `/users/attacker_uid` (`create`) | Valid body when `request.auth.token.email_verified == false` | `PERMISSION_DENIED` |
| 3 | **Shadow Field Injection** | `/users/attacker_uid` (`create`) | Valid `UserPrivate` + `{ "isAdmin": true, "role": "superadmin" }` | `PERMISSION_DENIED` |
| 4 | **PII Exfiltration** | `/users/victim_uid` (`get`) | Signed-in `attacker_uid` attempts to read `/users/victim_uid` | `PERMISSION_DENIED` |
| 5 | **Deck Parent Bypass / Orphan** | `/users/attacker_uid/decks/d1` (`create`) | Valid deck created when parent `/users/attacker_uid` does not exist | `PERMISSION_DENIED` |
| 6 | **ID Poisoning (1.5KB ID)** | `/users/uid/decks/<1500_chars>` (`create`) | Path variable `deckId` exceeds 128 chars or contains `/../` | `PERMISSION_DENIED` |
| 7 | **Denial of Wallet Array Bomb** | `/users/uid/decks/d1` (`update`) | `{ "cards": ["magsasaka", ... 500 items] }` (`cards.size() > 40`) | `PERMISSION_DENIED` |
| 8 | **Array Type Poisoning** | `/users/uid/decks/d1` (`update`) | `{ "cards": [12345] }` (`cards[0]` not string) | `PERMISSION_DENIED` |
| 9 | **Match Terminal State Unlock** | `/matches/room1` (`update`) | Attempting to reopen `status: "active"` after `existing().status == "finished"` | `PERMISSION_DENIED` |
| 10 | **Match Host Hijack** | `/matches/room1` (`update`) | Guest updates `{ "hostUid": "guest_uid" }` | `PERMISSION_DENIED` |
| 11 | **Client Timestamp Forgery** | `/matches/room1` (`create`) | `{ "createdAt": "1999-01-01T00:00:00Z" }` != `request.time` | `PERMISSION_DENIED` |
| 12 | **Query Scraping** | `/matches` (`list`) | Unscoped `collection('matches')` query without `hostUid`/`guestUid` filter matching auth UID | `PERMISSION_DENIED` |
