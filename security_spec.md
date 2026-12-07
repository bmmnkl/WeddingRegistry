# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Public Website Isolation**: Unauthenticated visitors may read `/weddings/main` (public schedule, venue, travel, published palette) and create a valid RSVP in `/guests/{guestId}` (`status` strictly `'Confirmed'` or `'Declined'`). Visitors cannot list `/guests`, read other guests' PII, or read/write planner collections (`/visionBoard`, `/quotes`, `/vendors`, `/budgetItems`, `/collaborators`, `/emailDrafts`).
2. **Collaborator Allowlist**: Planner operations require `request.auth != null`, `request.auth.token.email_verified == true`, and either the bootstrapped owner email (`sanjchandru1508@gmail.com`) or a matching document in `/collaborators/{collabId}`.
3. **Strict Schema & Size Bounds**: Every document enforces required keys, allowed keys (`hasOnly`), field types, string `.size()` ceilings, bounded array lengths, and immutable `createdByUid` / `createdAt` fields.
4. **Temporal Integrity**: `createdAt` and `updatedAt` are validated against `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated `list` on `/guests` -> `PERMISSION_DENIED`
2. Unauthenticated `get` on `/guests/guest-1` -> `PERMISSION_DENIED`
3. Public RSVP `create` with shadow field `isAdmin: true` -> `PERMISSION_DENIED`
4. Public RSVP `create` with `status: "Invited"` or `partyCount: 999` -> `PERMISSION_DENIED`
5. Public RSVP `create` with `guestName` > 120 chars (resource exhaustion) -> `PERMISSION_DENIED`
6. Unverified email token (`email_verified: false`) matching owner email -> `PERMISSION_DENIED`
7. Non-collaborator authenticated user attempting `list` on `/budgetItems` -> `PERMISSION_DENIED`
8. Non-collaborator authenticated user attempting `create` on `/collaborators` to self-promote -> `PERMISSION_DENIED`
9. Approved user attempting to spoof `createdByUid` on `/quotes` create -> `PERMISSION_DENIED`
10. Approved user attempting to mutate immutable `createdByUid` or `createdAt` on `/vendors` update -> `PERMISSION_DENIED`
11. Invalid path ID containing spaces/slashes (`../admin`) -> `PERMISSION_DENIED`
12. Unauthenticated `update` on `/weddings/main` -> `PERMISSION_DENIED`
