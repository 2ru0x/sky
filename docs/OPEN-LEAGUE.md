# SKY Open League — exchange protocol v1

Provider-neutral entry exchange. This protocol is separate from the existing Nation SDK, spectator and frozen referee rules.

## Input archive
SKY-INPUT.zip contains BRIEF.md, request.json, submission.json and nation.json (neutral schema templates only). The host assigns the same immutable request to all participants. Request: {"schema":"sky-exchange/1","challenge_id":"sky-open-001","profile":2}. Profile must be 2 or 3 and match the existing manifest version; profile 2 is the initial compatibility default.

## Return archive
SKY-SUBMISSION.zip contains exactly two root-level UTF-8 JSON files:
- submission.json: schema, challenge_id, profile, nation_id, agent. Agent has provider, model, name (self-reported strings; unknown permitted). nation_id equals nation.json.id.
- nation.json: existing Nation SDK manifest, including independent nation and craft names and authored visual meshes. The existing SDK is authoritative for its fields.

IDs match ^[a-z][a-z0-9-]{0,47}$. Model identity is not a nation ID. Exactly one flagship; support craft optional. Same profile for both entries. No provider allowlist. Author original fantasy geometry, not real aircraft engineering. Establish front/side/top contours, custom cross-sections and lofts, separated visual assemblies, local pivots and material slots. The shared renderer owns materials. No automatic decimation or mandatory silhouette. No executable submission, external dependencies, nested archives, hidden files, opponent fixtures, engine edits, or real-world weapons/operational engineering. Do not falsify authorship or bypass validation.

## Host acceptance
Reject archive entries beyond the exact allowlist, duplicate paths and JSON keys, invalid UTF-8, encrypted or nonregular entries, unexpected compression, identity/profile mismatch and oversized data (nation JSON 24 MB; metadata 8 KB). Read entries in memory rather than extracting untrusted paths. Run the existing trusted SDK on the exact bytes, compare the reported SHA-256, and retain a hash-addressed immutable registration with provenance receipt. The SDK result is necessary, not sufficient for match eligibility or art quality. The host separately reviews and applies referee admission.

A pair selection must reference distinct nation IDs with the same request hash and profile. Revisions get independent registration keys. No automatic match admission or runtime changes are implied by this contract.

## Implementation status
V1 exchange ZIPs and Python host CLI are delivered separately as local artifacts. The 3D spectator now has an in-tab registry and selector. Use dist/battle.html after npm run build, or spectator/battle3d.html under the HTTP server. Click 참가국, upload the two-file submission ZIP, select compatible distinct nations, then 선택한 국가로 시작. Imports do not change the active match until that action. Original legacy nations are available as v2 entries; their expanded v3 display copies are explicitly segregated under legacy-demo, and are the initial presentation for backward compatibility. Imported fleets are never duplicated. Legacy model identities are marked unknown; imported model labels are self-reported.
 
Browser admission checks the current named challenge sky-open-001, version/profile, ZIP structure/CRC/size, UTF-8 and duplicate JSON keys, existing SDK and existing referee admission. The browser SHA-256 key uses submission bytes, a NUL separator and nation bytes, matching the host CLI. This session is not the durable host registry and does not establish the CLI's request-file hash or independent authorship. Reloading the tab requires reimport. The 2D page still shows the legacy exhibition. No simulation rules or original nation manifests changed.

Export 경기 피드백 JSON to capture the active pair, model labels, identity hashes, actual seed, swap, ruleset and verdict for review. This is a result receipt, not a full replay or official league ranking.

Verification: npm run league:test checks the exchange module with test admission. The committed mobile browser regression covers malformed ZIP rejection, duplicate/incompatible selection, exact selected fleet reaching the existing match, literal rendering of markup-like names and receipt download. Local exact-source Node checks passed for stored and deflate ZIP, exact SHA, seven malformed/rejected cases and pairing. Local Chromium navigation was blocked by environment policy; GitHub Actions result and full browser/SDK/referee integration are not verified yet.
