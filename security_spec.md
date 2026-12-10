# Security Specification & Payload TDD — StockVenta Multi-Comercio

## 1. Data Invariants
1. **Strict PII Isolation (`/users/{userId}`)**: Only the authenticated user matching `userId` may read or write their profile document; list queries are denied (`allow list: if false`).
2. **Atomic Store Ownership (`/stores/{storeId}` & `/stores/{storeId}/members/{uid}`)**: A store cannot be created unless `ownerId == request.auth.uid` AND the owner's membership record (`/stores/{storeId}/members/{uid}`) is created atomically in the same batch (`existsAfter` / `getAfter`).
3. **Verified Email Invitation Flow (`/storeInvites/{inviteId}`)**: Only the store owner can create or delete invites for their store. Only an authenticated user with `request.auth.token.email_verified == true` and `email == request.auth.token.email.lower()` can accept a `pending` invite atomically while writing their `operator` membership doc.
4. **Master Gate Subcollection Isolation (`/stores/{storeId}/...`)**: Every store subcollection (`products`, `sales`, `sessions`, `settings`, `customers`) validates membership via `exists(/databases/$(database)/documents/stores/$(storeId)/members/$(request.auth.uid))`. Removing an operator immediately revokes all access.
5. **Operator Least Privilege**: Operators can read/write `products`, `sales` (create only), `sessions` (open/update open), and `customers`, and read `settings`. Operators CANNOT modify `settings`, modify `/stores/{storeId}`, invite/remove members, delete `products`, delete `customers`, or delete/cancel `sales`.
6. **Immutability & Terminal States**: `sales` are immutable after creation (`allow update: if false`). `WorkDaySession` documents cannot be updated once `status == 'closed'`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read/write**: Read `/stores/store_1/products/p1` with `auth == null`.
2. **PII Cross-Read**: User B reads `/users/userA_uid` or attempts `list` on `/users`.
3. **Spoofed Owner on Store Creation**: User B creates `/stores/store_2` with `ownerId: "userA_uid"`.
4. **Orphan Store Without Member Batch**: User A creates `/stores/store_3` without writing `/stores/store_3/members/userA_uid` in the same batch.
5. **Self-Promotion to Operator/Owner**: User C creates `/stores/store_1/members/userC_uid` with `role: "owner"` or without a matching `pending` invite.
6. **Email Spoofing Attack**: User C with `email_verified: false` (even with matching email string) tries to list or accept `/storeInvites/inv_1`.
7. **Reuse Accepted Invite**: User C tries to create a second membership using an invite whose status is already `'accepted'`.
8. **Operator Modifying Store Settings**: Operator tries to update `/stores/store_1/settings/app_settings` (`exchangeRateUsdToBs`).
9. **Operator Deleting Product or Sale**: Operator tries `delete` on `/stores/store_1/products/p1` or `/stores/store_1/sales/s1`.
10. **Shadow Ghost Field Injection**: User creates a `Store` or `Product` with an extra field `isAdmin: true` or `verified: true` (`keys().hasOnly(...)` blocks it).
11. **ID Poisoning / Oversized Payload**: Client creates document `/stores/<200-char-junk-id>` or sets `name` > 200 chars.
12. **Terminal State Mutation**: Operator/Owner attempts to update a `WorkDaySession` whose existing `status` is `'closed'` or update an immutable `Sale` document.
