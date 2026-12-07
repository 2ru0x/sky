# IRON SKY v0.2
A fictional airship design league with deterministic game combat (SKY-BAT): two nations' independently designed flagships and escorts fight for 60 minutes in a shared game space. Not a real-world weapons or aircraft engineering simulator. Two nations submit independently authored geometry and data-only resource manifests; a common referee runs deterministic sporting matches. Open spectator/index.html through an HTTP server or run npm run build and open dist/index.html. Node 22+, no dependencies. npm test runs the SDK/referee checks. Read AGENTS.md, constitution/RULES.md, sdk/README.md and TRACE.md before development. The sample assets are placeholders, not an art quality ceiling. Fronsen is not an independent submission. The shared renderer owns visual motion and materials; authors retain full geometry freedom.

## Verification and scope
`npm test` covers SDK and deterministic referee contracts. `npm run build` creates the standalone spectator. CI also runs a Chromium smoke test against the standalone and HTTP-module entry points. See [integration audit](docs/INTEGRATION-AUDIT.md) for outstanding requirements. The registered Arken and Fronsen manifests supersede the original fixtures. Their authorship and rule ratification are not independently certified. Civic research is evaluated separately and is not a route-performance upgrade.

## Independent exhibition submission
`npm run sdk:check -- path/to/nation.json` validates a UTF-8 submission. `npm run sdk:pack` creates the independent validator package under dist/sdk; `npm run sdk:test` tests its extracted contents on Linux. CI publishes the archive as independent-exhibition-sdk. The package excludes nation fixtures and the simulator; only validation, rules and a neutral schema placeholder are included.

Shared surface standard: Material Lab V2-derived procedural WebGL shading on authored meshes, with a flat fallback. See sdk/README.md and docs/SURFACE-STANDARD.md.

The spectator uses a cosmetic procedural seascape; see docs/ENVIRONMENT-STANDARD.md. It does not change route geometry or scoring.

A referee-owned fictional glyph contest runs automatically in the existing match. The spectator and replay report its separate points, meter and result. It breaks simultaneous docking ties only. See constitution/RULES.md; this is a nonphysical game mechanic, not aircraft combat.

## First-round exhibition
Open the spectator with the two registered manifests. The same seed is used for two independently reset legs with exchanged ends, as required by the constitution. Watch either leg, move to the other using the play or other-leg control, and review the tally after both have reached their recorded verdict. Export the current replay or the full first-round JSON (both complete leg replays and both input manifests). Changing a seed or importing a validated nation creates a new round only when explicitly started or accepted. No additional overall winner or tie-break rule is introduced. Rendering fits the actual posed geometry to the spectator without altering vertices or affecting scoring.

## Watching a match
`npm run build`, then open `dist/battle.html`: a real-time WebGL replay of the 60-minute engagement between the two registered fleets — lit hulls with articulated turrets, sky, sea and the seeded cloud layer, tracers, muzzle flashes, impacts, fires, smoke trails, explosions and sinking wrecks. Cameras: director (automatic cuts to the action), chase, free orbit (drag / pinch), tactical. Seed and side swap can be changed in the page. Everything on screen is derived from the deterministic replay; the 2D judging view is `dist/battle-lite.html`, the noncombat exhibition stays at `dist/index.html`.

## Fleet engagement (SKY-BAT)
`npm run battle` runs a 60-minute headless match of the two fixtures and prints verdict and statistics; `spectator/battle.html` (or `dist/battle.html`) replays it with tracers, impacts and fleet state. Rules: constitution/RULES.md (SKY-BAT). Schema: sdk/README.md. Gap audit: [docs/COMBAT-AUDIT.md](docs/COMBAT-AUDIT.md).

### Expanded spectator roster
The 2D/3D spectator starts with an expanded exhibition roster (Arken 9, Fronsen 6), derived without modifying the authored submissions. Extra support craft reuse the original models and are unarmed; the original competition manifests remain available for the original headless fixtures.


## Destination objective (SKY-DELIVERY 1.0)
The default 3D page now uses a fictional neutral-station transfer objective rather than elimination as its verdict. Each flagship follows a shared game course; reaching the marker starts virtual transfer. One flagship loss is not an immediate opponent victory. The authored envelope affects only a provisional dimensionless service-duration score; this is not a physical flight or targeting upgrade. World-space destination rings, event camera, progress HUD and match feedback read the same replay state. Add `?mode=legacy` to the 3D URL to replay the frozen elimination rules. Run `npm run delivery:test` for the objective regression; the existing browser suite checks the new default separately.


SKY-DELIVERY 1.1 replaces the destination rings with seeded 3D coastline meshes and replay-driven stylized ground effects. The wider course and common scoring window remove the first-arrival automatic win. Terrain is scenery, not a new physical collision or ground-weapon model. Run the existing delivery regression for mesh and scoring invariants.
