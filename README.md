# IRON SKY v0.2
A fictional airship design league, not a realistic combat or aircraft engineering simulator. Two nations submit independently authored geometry and data-only resource manifests; a common referee runs deterministic sporting matches. Open spectator/index.html through an HTTP server or run npm run build and open dist/index.html. Node 22+, no dependencies. npm test runs the SDK/referee checks. Read AGENTS.md, constitution/RULES.md, sdk/README.md and TRACE.md before development. The sample assets are placeholders, not an art quality ceiling. Fronsen is not an independent submission. The shared renderer owns visual motion and materials; authors retain full geometry freedom.

## Verification and scope
`npm test` covers SDK and deterministic referee contracts. `npm run build` creates the standalone spectator. CI also runs a Chromium smoke test against the standalone and HTTP-module entry points. See [integration audit](docs/INTEGRATION-AUDIT.md) for outstanding requirements. The two bundled nations are fixtures, not independent competitors. Civic research is evaluated separately and is not a route-performance upgrade.

## Independent exhibition submission
`npm run sdk:check -- path/to/nation.json` validates a UTF-8 submission. `npm run sdk:pack` creates the independent validator package under dist/sdk; `npm run sdk:test` tests its extracted contents on Linux. CI publishes the archive as independent-exhibition-sdk. The package excludes nation fixtures and the simulator; only validation, rules and a neutral schema placeholder are included.

Shared surface standard: Material Lab V2-derived procedural WebGL shading on authored meshes, with a flat fallback. See sdk/README.md and docs/SURFACE-STANDARD.md.

The spectator uses a cosmetic procedural seascape; see docs/ENVIRONMENT-STANDARD.md. It does not change route geometry or scoring.

A referee-owned fictional glyph contest runs automatically in the existing match. The spectator and replay report its separate points, meter and result. It breaks simultaneous docking ties only. See constitution/RULES.md; this is a nonphysical game mechanic, not aircraft combat.
