# TRACE
## SKY-001 / T1
Local prototype: 8 tests, browser smoke test previously reported. Both remote attempts initially returned 404; resolved by GitHub App installation. Repository initialized with development contract.
## SKY-001 / T2
- Data-only SDK v2: arbitrary independent meshes, hierarchy, local pivots, shared semantic materials and cosmetic articulation. Fixed style whitelist removed. Rendering budget separate from resource ledger.
- Deterministic fictional referee, JSON examples, spectator, build and tests. Fixture verdict {"winner":"fronsen","reason":"docking","t":871}.
- 14 in-memory JavaScript checks passed in the authoring environment, using functions serialized into the source modules. Node/build/browser execution of this revision not verified here. CI configuration provided; check actual run separately.
- No independent Claude package, production art, UV/PBR texture pipeline, physics-grade flight simulation or balance certification. No real weapons or combat algorithms.

## SKY-002 / T1 — shared inventory ledger
Added dimensionless hull bay limits and finite maintenance supplies, included in national resource validation. Support circuit credit requires stock consumption; spectator reports stock and bay usage. Updated fixtures, SDK and rules. Existing role limits and geometry independence retained. Six regression cases added; actual CI result to be checked. No real weapon/ammunition model.

## SKY-003 / T1 — simulation/replay coherence
- Scope: neutral fictional league, no real flight dynamics or weapon-related engineering. Visual geometry and texture untouched.
- Exact terminal position and stationary state; snapshot every discrete event; sample replay by timestamp instead of frame index. Interpolate continuous display fields only; do not interpolate across resets or terminal flags.
- Added five regression tests. Node and build execution must be confirmed by CI. Known limits: scalar synthetic route, support circuit reset still explicit, no real-world geometry-derived performance, no browser execution verification.

## SKY-003 / T2 — abstract resource conservation
- T1 GitHub CI success (47657419603).
- Replaced indefinitely reusable maintenance benefit with debited finite integer credits, explicit stock and credit conservation, and per-tick invariant. Retained existing national and hull credit limits, exposed installed resource breakdown, and updated spectator accounting.
- Added seven regressions including exact bay bounds, aggregate budget rejection, real exercised consumption path and ablation. CI pending at authoring. No physical packing, weapon systems, or geometry-derived aircraft performance. No external assets changed.

## SKY-003 / T3 — generic cosmetic scene graph
- T2 CI success (47657651238).
- Added optional independent joint nodes, multiple mesh attachment, ordered local rotation/translation, nested transforms and strict reference validation. Legacy path retained. Viewer reports joint count and uses rest-pose extent for rigged submissions. No asset, texture, material or sporting rule changes.
- Eight regression cases: shared nodes, nested composition, rest geometry/material, operation order, malformed rig rejection, nonmutation and referee independence. CI pending at authoring. Browser visual inspection and physical constraint solving not performed; rig is cosmetic only.

## SKY-003 / T3.1 — user clarification / optional fleet
- T3 CI passed (47657977460). Made support craft optional; exactly one flagship remains required and shared budget unchanged. Render ceilings explicitly separate from competition, no geometry score or silent simplification. Documented monumental flagship design intent and noncombat policy boundary. No geometry/texture changes.
- Four regression cases: solo match, mandatory unique flagship, solo determinism, increased mesh detail does not alter ledger or verdict. CI pending at authoring. No physical size model, combat policies, or responsiveness simulation added; T4 still pending.

## SKY-003 / T4 — sporting priority policy and checkpoint vouchers
- T3.1 CI success (47658548432). Retained optional support and fixed budgets. Added validated per-craft declarative sport policy, mandatory terminal overrides, deterministic decision phase and action events. Removed support course teleport/reset; checkpoint voucher redemption now has an opportunity before match end. Vouchers apply only to abstract flagship energy accounting. No enemy inputs, combat tactics or aircraft engineering. No visual asset changes.
- Eight additional regressions, including same-input priority ablation, early redemption, deterministic order independence and finite stock. CI pending at authoring; browser performance/visual review and competitive balance not verified.

- First T4 CI failed because no-reset fixture exceeded existing bay limit (39 installed + 2 stock > 40). Corrected fixture to 1 stock; no budget relaxation or assertion weakening. Retest required.

## SKY-003 / T5 — virtual exhibition function dependency
- T4 corrected CI success (47658932629). Introduced independent virtual inspection reader/stamp states, dependency blocking, bounded recovery, once-only approvals and per-tick invariants. Referee checkpoint/final approval and replay/spectator status linked; immutable updates preserve prior frames. No nation assets/materials changed.
- Eight regressions: dependency loss, restoration, duplicate prevention, invalid state, nonmutation, integrated event, no-interruption ablation, discrete replay. CI pending at authoring. Scope is nonphysical sporting administration; aircraft component failure, structural damage and flight dynamics are not implemented.

## SKY-003 / T6 — civic research and exhibition portfolio
- T5 CI success (47659164693). Optional two-stage archive, language and accessibility tracks with shared industry charge and separate civic exhibition evaluation; no effects on route state or victory. Spectator reports audience coverage; existing manifests default to zero research. No assets changed.
- Nine added regressions include schema, costs, shared-budget rejection, same-input ablation, equal-cost specialty tradeoffs, enumeration of all 27 civic portfolios and audience coverage. Enumeration checks absence of a single same-cost portfolio dominating all peers, not general balance or real service quality. Simulated deliverable IDs, not actual cultural content. CI pending at authoring. No aircraft technical progression or combat optimization implemented.

## SKY-003 / T7 — integration audit
- T6 CI success (47659393393). Inspected SDK, budgets, referee, policy, inspection, research, replay and spectator boundaries. Fixed failed-import transaction, invalid swap state and replay alias to submitted parts. Updated stale SDK wording. No geometry/material/texture changes.
- Added five core checks and two actual Chromium entry-point smoke cases to CI. Browser run pending at authoring. Documented noncompetitive/fixture-only functions and remaining original requirements in docs/INTEGRATION-AUDIT.md; no independent Claude submission or physical engineering completion claimed.

- First T7 CI (47659639673): 74 core checks and build passed; browser setup failed because ubuntu-latest resolved to 26.04, unsupported by pinned Playwright 1.56.1. Pin Ubuntu 24.04; actual browser execution must be confirmed on rerun.

## SKY-004 / T1 — independent exhibition SDK
- T7 corrected CI success (47659708042), both Chromium entry points. Added isolated validator package, CLI with UTF-8 byte ceiling and SHA-256 report, neutral schema template, exact archive allowlist, extraction tests and CI artifact publication. Browser shares parser limit. No fixture/texture/model edits or simulator distribution in SDK.
- Updated scope and distribution documentation. T5/T6 retained as separate non-engineering features; not treated as original engineering milestones. CI and artifact publication pending at authoring; external independent entry still absent.

## SKY-MAT / T1 — shared procedural surface standard
- T1 SDK CI success (47660058469). Transferred user Material Lab V2 visual vocabulary and tuned finish defaults to shared WebGL mesh renderer, preserving authored assets and common referee. Added explicit finish slots, object-local triplanar sampling, depth test and Canvas fallback. Added browser assertion for actual WebGL selection and core material independence check. CI pending. Not full laboratory parity; no art acceptance or mobile performance measured. SKY-004 T2 submission spec remains pending.

## SKY-MAT / T2 — reference fidelity and same-camera audit
- T1 CI success (47661255268). Read user-provided Material Lab V2; local browser used CPU fallback, not original WebGL parity. Identified missing chip color/metalness, rivet highlight, uneven filtering and hard highlight clipping in T1. Restored those appearance-only mechanisms in host shader. No geometry, material assignments, or match engine changes.
- Added actual fixture T1/T2 WebGL render comparison at two angles, silhouette alpha-mask equality, pixel-change assertion and artifact publication. CI pending at authoring. Visual quality and full V2 feature parity not certified; local reference CPU image is not a matched GPU benchmark.

## SKY-ENV / T1 — cosmetic sky and sea shader
- SKY-MAT T2 CI success (47661646639). Replaced spectator's flat gradient with separate WebGL sky/cloud and water reflection shader, fixed illustrative horizon, time-driven water normals, haze and explicit gradient fallback. Background samples replay time and weather only, without changes to rules, geometry or model materials. Bounded background fill resolution.
- Added Chromium shader-path, animated sky/sea, deterministic repeat and screenshot checks. CI pending at authoring. No actual terrain, unified model lighting, mobile benchmark or aesthetic acceptance claimed.

## SKY-ENV / T2 — visual review and shared illumination
- T1 CI success (47662062194); actual screenshots downloaded and inspected (15993391685). Flat elongated clouds and repetitive water bands observed. Revised decorative cloud layers, water filtering and shared atmosphere lighting, with modest visual distance haze. Preserved all model and referee files. Added same-time comparison artifact and weather-dependent mesh color / silhouette regression. CI pending; T2 render review and device performance not yet confirmed.

## SKY-ENC / T1 — automatic fictional encounter integration
- SKY-ENV T2 CI passed (47662357912). Added a default referee-owned fictional glyph contest, active after both flagships clear checkpoint one, simultaneous rounds, finite meters and points, completion and tie-break result. No mode switch. Replay and spectator expose discrete state. Geometry, resource accounting, route policy and SDK inputs retained.
- Pure step symmetry, immutable input and point conservation checked in authoring; five core regressions added. CI pending. No physical combat, targeting, weapon or aircraft damage model, visual engagement effects, or independent opponent verified.

## SKY-ROUND / T1 — first-round exhibition readiness
- Baseline d0e8e00c76c073fdf17bbd4c72d1d6e678ec3172: registered Arken (3 hulls) and Fronsen (2 hulls); Verify CI 47685987891 and Pages 47685986663 completed successfully. Registration commit records checked; independent authorship not certified.
- Existing constitution's two equal-seed, exchanged-end legs now form one referee-owned round; each leg retains the existing verdict, reset, event stream and replay. The spectator shows both leg outcomes and win/draw tally, allows replay and full record export including both input manifests. No new overall winner/tie-break, budget, scoring, physical combat or agent algorithms. Registered assets unchanged byte-for-byte.
- Actual Arken flagship has 73,459 visual vertices and raw coordinates up to 94.8; former fixed per-role scale could clip it badly. Cosmetic view now uses cached posed bounding radius across course/terminal/docked states and bounds display slots. No mesh changes or size-to-performance link.
- Added four core regression checks and browser checks for two-leg navigation, completion, full export, reset and pose-fit bound. Local Git clone blocked by DNS; execution of this revision and real browser visual/performance acceptance require CI/device verification. No independent opponent certification or balance claim.

## SKY-BAT / T1 — fleet engagement engine (Claude)
- Scope: replaces the missing combat layer with a deterministic 60-minute 3D game engagement: arms catalog and ledger, manifest schema (forward/scale/doctrine/weapons), geometry-derived hit volumes, point-mass flight model, doctrine AI, fire control (arcs, slew, lead, friendly-line hold), ballistics with swept hits, damage/verdict, compact replay (frames + shot table + events), CLI runner and battle spectator. Race referee, encounter, inspection, research and surface/environment code untouched.
- Fixtures: both nations armed with test loadouts (flagship 1 battery + 2 cannons, escort 2 fixed guns); `forward: "-x"`, scale 30/12. Three core tests that rebuild the support craft as a four-part race derivative now drop its armament explicitly (bay 39/40 cannot also hold guns); the rig-swap test re-anchors mounts to the new rig. No assertion weakened.
- Verified locally (Node 22.23.5): `npm test` → 81 core + 35 battle checks; `npm run build` (dist/index.html, dist/battle.html); `npm run sdk:pack` + `npm run sdk:test` (allowlist now includes engine/arms.mjs); tests/browser.test.mjs run against local Chrome via Playwright 1.63 instead of pinned 1.56.1 — standalone and module smoke passed; battle pages loaded with no page errors and rendered tracers. Full 60-min fixture match ≈0.5 s, replay ≈2.4 MB.
- Not verified: GitHub CI run, pinned Playwright 1.56.1, mobile performance, competitive balance (fixtures: arken wins seeds 1729/7/99 on flagship integrity). Known limits listed in docs/COMBAT-AUDIT.md §8.

## SKY-BAT / T2 — located damage, detection, collisions, aim joints, GLB import (Claude)
- Scope: engine/battle.mjs (replay v4): located weapon/propulsion/bridge damage; team detection with a seeded cloud layer and contact memory (fire only at contacts); hull collisions; mount frames; ballistic friendly-line hold with backstop; per-shot mount angles; `friendlyFire`/`collisionDamage` accounting. engine/arms.mjs: weapon hp, `frame`, `yawJoint`/`pitchJoint` validation. sdk/visual.mjs: `aim` rig channel. Spectator: aim-joint posing, fog-of-war ghosts, cloud band, subsystem readout. New scripts/sweep.mjs and scripts/glb2nation.mjs; nations/fronsen/wing (converted 300 m flying-wing candidate, 23 parts / 34,906 vertices / 59,040 triangles / 12 joints / 6 weapons); dist/battle-wing.html.
- Behaviour fix found by T2 runs: strike escorts held a +120 m offset to their aim point so fixed guns (±4° pitch) never bore — the T1 Fronsen escort fired 0 rounds. The offset now only applies beyond 2500 m.
- Tests: the T1 assumption "no friendly hit ever" failed once dispersion + manoeuvre met a miss travelling past the target; fixed in the engine (whole-flight, predicted-position check), test kept as is. The T1 arc test assumed an impossible arc fires zero rounds — not true for a rear/downward arc in a dogfight; replaced by a per-shot arc check (every shot records its mount angles) plus a ≤2% rate bound. Damage reconciliation now includes friendly fire and collision damage.
- Verified locally (Node 22.23.5): `npm test` → 81 core + 55 battle checks; `npm run build`; `npm run sdk:pack` + `npm run sdk:test`; dist/battle.html and dist/battle-wing.html opened in local Chrome (Playwright) with no page errors and screenshots checked. Sweep (5 seeds × both sides): fixture 10/10 arken, wing candidate 10/10 arken.
- Not verified: GitHub CI, module spectator over HTTP (local server was not permitted in this session), mobile performance. Balance deliberately not tuned by the author (participant on the Fronsen side). Rigid-body aero excluded (COMBAT-AUDIT §8).

## SKY-BAT / 1.0 — stabilization and ruleset freeze (Claude)
- Rule hole closed: `scale` was free down to 0.05, so a flagship could shrink to a 1.5 m hit volume. Size classes added (flagship 150–400 m, support 6–60 m, largest dimension), enforced by the referee (`checkSizeClass`). All fixtures and the wing candidate pass. This is the only rule change; no balance number was touched.
- Ruleset frozen as `SKY-BAT 1.0` (replay field `ruleset`). tests/stability.test.mjs fingerprints all rule constants (a7643482) and a golden seed-1729 fixture match (6d12fd9a); runs mirror fairness (2 fixtures × 10 seeds × both sides, 30–70% band) and 16 fuzzed legal fleets (invariants, determinism, <5 s, <12 MB).
- scripts/fuzz.mjs: random rule-legal fleets + invariant checks + dominance report. Run: 40 designs × 2 fixtures × 2 sides × 60 min → 0 faults, 0 dominant designs, worst 0.6 s / 3.6 MB / 1,816 shots. Targeted probes recorded in docs/COMBAT-AUDIT.md §9 (strike doctrine weak, intercept strong; reported, not tuned).
- Verified locally (Node 22.23.5): `npm test` → 81 core + 55 battle + 12 stability checks; build; sdk pack/test; dist battle pages in local Chrome.
- Not verified: CI, non-V8 runtimes for the golden digest, mobile performance.
- Spectator effects (presentation only, spectator/effects.mjs): smoke trails from hulls under 60% integrity and from wrecks, fires under 30%, muzzle flashes, impact bursts with sparks, blasts on disabled mounts and collisions, destruction fireball with shock ring, debris and chained secondary blasts, sinking wrecks. All derived from the replay with deterministic jitter (scrubbing is stable); toggle "이펙트". Golden match unchanged. Frame cost with effects on/off is within noise in headless Chrome (software raster); the 59k-triangle wing candidate costs ≈0.5 s/frame there with or without effects — renderer cost, LOD for spectators is a follow-up.

## FRONSEN / 1 — Fronsen fleet submission (Claude, Fronsen design bureau)
- Submission: nations/fronsen/nation.json replaces the temporary engine-test Fronsen. Flagship 전익함 질풍 (f-gale): flying wing, 158 m span / 60 m / 14.2 m with turrets, hull+drive+2 brace (hp 3600, armour 50%), doctrine evade; twin main battery on the spine, 4 cannons (2 trailing-edge stingers, keel ball, port belly ball), 4 gun turrets (2 dorsal wing, dorsal aft, starboard belly ball), all with aim joints. Escort 요격기 칼새 (f-swift): 12 m interceptor, hull+drive+brace, screen, 2 fixed guns. Ledger: industry 63, energy 41, volume 97/100, components 7, arms 36/40.
- Source and provenance: nations/fronsen/source (fwing.py, fescort.py, geo.py, flagship.slots.json, fleet.loadout.json, assemble.mjs). Rebuild is byte-reproducible (part order was nondeterministic in the first build and changed match outcomes; fixed). Python: numpy, scipy.
- How it was chosen: stat search on box proxies with the target extents against the Arken fixture and variants, then a co-evolution round against our own finalists, then threat archetypes (battery kiter, armour brick, escort swarm, gun boat, mirror). On real geometry the no-battery optimum could not answer battery kiters under evade, so a twin main battery was added by trimming ammunition.
- Self-review fix: the generator flipped the belly ball turrets twice, so three ventral positions sat inside the wing and were declared upright (firing up through our own wing). Fixed; assemble.mjs now refuses a dorsal slot that is not on top and upright or a ventral slot that is not underneath and inverted (verified to reject the old build). Visual aim was checked separately: every turret mesh points where the referee fires (Kabsch fit, 0.00° error at sampled angles).
- Result after the fix, 10 seeds × both sides × 11 opponents: 87.5% (the earlier 89.5% included the illegitimate upward-firing belly turrets). After the final design pass (same envelope: actuator fairings, spine ribs, command glazing, gear blisters, armoured leading edge, rails; escort redesigned with fences, raked tips, framed canopy; dark league palette via loadout material map): 85.5% (worst: old Fronsen fixture 7.5/20, proxy-self 11/20, battery kiter 11.5/20). Small geometry changes move results by about ±2 points because outcomes are chaotic.
- Crew-scale audit (1.8 m crewman beside every position): manned weapons had been built 2-3x too large. Resized from WWII equivalents: dorsal powered turret 2.4 m drum / ~2 m barrels, gun ball 1.3 m, cannon ball 1.75 m, tail cupola 2 m, main battery a ~9 m twin cruiser-calibre mount, hatches 0.85 m with foot steps, astrodomes 1.1 m; windows, rails, bridge and escort cockpit were already at crew scale. Height with turrets 17.3 → 14.2 m (hit semi-axis 8.6 → 7.1 m). Final, 10 seeds × both sides × 11 opponents: 87.7% (worst: old Fronsen fixture 3/20, battery kiter 14/20). Opponents are guesses; GPT's real Arken is unknown.
- Arcs declared are only those the real mount positions can physically cover, although the engine does not check this (reported in COMBAT-AUDIT §10 with the other observations).
- Repo changes outside the submission: SKY-BAT 1.0 reference fleets moved to tests/fixtures (arken, fronsen, wing) so live submissions no longer move the golden digest; stability test now admits every live submission (schema, ledger, size class); converter gains fixed-airframe guns (`fixed: true`) with a test; build drops the old wing preview page. No rule constant or engine behaviour changed (fingerprints unchanged).
- Verified locally: `npm test` → 81 core + 56 battle + 14 stability; build; sdk pack/test; dist/battle.html in local Chrome with no page errors.

## SKY-BAT / MAIN — combat on the first-round main, armed fleets, 3D spectator (Claude)
- Base: origin/main 3e3d34d (GPT's first-round exhibition workflow). SKY-BAT 1.0 and FRONSEN 1 re-applied with 3-way merges; README/TRACE conflicts resolved by keeping both histories. No rule constant or engine behaviour changed (stability fingerprints a7643482 / 6d12fd9a unchanged).
- Nations: main had both fleets stripped of armament (noncombat registration). Fronsen restored to the bureau's final submission. Arken: registered geometry normalized to the league frame and crew scale (see nations/README.md) with a minimal placeholder loadout; its author should replace it. Core race-derivative tests now strip armament from every hull (the armed 3-hull Arken otherwise exceeds national volume once the test rebuilds an escort as a four-part racer); the rig-swap test also drops aim-joint references. No assertion weakened.
- Spectator: new spectator/battle3d.{html,mjs} -> dist/battle.html. WebGL1 + OES_standard_derivatives. Shares the league's atmosphere model and Material Lab V2 surface finishes (linear-light shading, gamma out) with real view vectors; per-hull static buffers plus per-aim-joint buffers driven by the replay's recorded mount angles (joint maths mirrors sdk/visual.mjs poseVisual). Sky dome, analytic swell sea with sun glint and distance fog, seeded cloud puffs at the replay's cloud altitude and cover, additive tracers/flashes/fires/explosions/shock rings, sorted smoke and cloud billboards, sinking wrecks and splash. Director camera (event-driven cuts: kills, mount losses, collisions; otherwise chase/side/low/wide/flyby by segment), chase, orbit (mouse/touch), tactical (frames both flagships). HTML HUD: fleet integrity, clock, verdict, kill feed, ship labels with detection state. Previous 2D page kept as dist/battle-lite.html; dist/index.html (exhibition, CI audits) untouched.
- Verified locally: npm test 85 core + 56 battle + 14 stability; build; sdk pack/test; tests/browser.test.mjs (standalone + modules exhibition smoke and audits, new 3D battle smoke at 390x844) against local Chrome with Playwright 1.63 instead of pinned 1.56.1; screenshots inspected at several times/cameras desktop and mobile; no page errors. Headless software WebGL: ~130-180 ms/frame (GPU devices will be far faster; not measured).
- Not verified: GitHub CI run, real-device GPU performance, Safari/iOS WebGL.


## SKY-VFX / T1 — spectator polish
- Presentation only: irregular layered warm sprites, shaded smoke, stylized angular debris in WebGL and Canvas. Existing event timing, replay, authored meshes, fleet counts and referee unchanged. No new simulation rules.
- Fleet multiplier not applied: current constitution requires one flagship per nation and frozen admission rules. Do not misrepresent cosmetic duplicates as registered craft.
- Source replacement checks passed; Node, browser visuals and device performance not executed in this editing environment. CI must verify.


## SKY-FLEET / T1 — expanded registration capacity
- Added explicit version 3 roster profile: 4→12 craft per nation; tripled abstract non-armament national credits; preserved unique flagship, arms cap, per-hull and geometry limits. Mixed profiles are rejected by both match entry points. Version 2 and its frozen fingerprints remain unchanged; expanded replay identifies its separate profile.
- Added admission boundary, profile consistency and 12-per-team noncombat replay checks. Original submitted manifests remain unmodified; no automated duplication or combat mechanics changes. Source replacement checks passed. Node/CI/browser and expanded battle performance not verified in this environment.


## SKY-FLEET / T2 — spectator roster activation
- Both 2D and 3D spectator entry points now expand the actual exhibition roster to 3× original craft count via one shared helper, including standalone builds. Arken 3→9, Fronsen 2→6. Extra support craft reuse authored geometry, have unique IDs and no weapons; original submitted craft and files remain unchanged. One flagship per side. No changes to referee algorithms or armament.
- Added roster size, admission, nonmutation and unchanged-original checks, plus browser replay count assertion. New CI and device performance pending.


## SKY-UI / T1 — minimal spectator UI
- Added reversible touch/keyboard UI toggle for the 3D spectator. H toggles; Escape restores; ?ui=0 starts minimized. HUD, labels, feed and controls hide together while canvas, camera and playback remain active. Skips hidden DOM updates. No referee, roster or rendering-asset changes.
- Browser regression covers hide/restore and keyboard controls; CI pending at authoring.


## SKY-VFX / T2 — dynamic light and layered volume approximation
- WebGL1 spectator: animated domain-warped flame, density/optical-depth smoke, directional normal approximation, local warm light scattering and diffuse/specular response on authored surfaces, smooth additive halo and view-depth alpha sorting. Bounded three-light uniforms per surface, cached repeated historical samples. Existing replay, roster, geometry, 2D fallback and referee unchanged.
- Browser regression exercises the new shaders and records an event screenshot when the fixture contains a destruction event. No visual quality or real-device performance claim before CI and inspection. No true volumetric solver or multi-pass bloom; see docs/VFX-STANDARD.md.


## SKY-OPEN / T1 — provider-neutral exchange
- Added docs/OPEN-LEAGUE.md; defines common request, strict data-only ZIP envelope, independent nation/model identity, host-owned admission and hash-addressed registration. Profile 2 initially selected for compatibility; profile 3 supported by the contract.
- Local delivery includes input ZIP, return template ZIP and Python host CLI. Envelope tests passed for valid input, unexpected entry, traversal, duplicate entry/key, ID/profile mismatch, invalid UTF-8 and refusal to register without SDK validation. No full SDK or browser integration tested. Host CLI is delivered separately, not yet committed; current referee, manifests and spectator are unchanged.


## SKY-OPEN / T2 — 3D browser participant selection
- Added spectator/league.mjs, dialog UI and standalone build inclusion. Provider-neutral data-only ZIP admission, bounded extraction, checksum, strict JSON, SHA-256 keys, existing SDK/referee admission. In-tab entries and pair gating by challenge/profile/distinct nation. Existing display-expanded legacy pair remains the initial demo; original entries are separately selectable and imported rosters are not duplicated. Model identity is self-reported; legacy unknown. No engine or original manifest changes.
- Selected manifests replace the actual existing simulation input only when explicitly started; renderer buffers/camera/focus are reset, rerun uses active pair. Escape untrusted display names in existing HUD and labels. Feedback JSON includes actual active pair, seed, swap, ruleset and verdict. 2D fallback and durable host registry are not integrated.
- Node 22 local audit used byte-identical league.mjs (Git blob 07203c1d8b0c3005f6b1e8d3feb4a2eb2718c25a): stored and deflate, exact SHA-256, seven rejected cases, compatible/incompatible pairing passed. Added npm run league:test and full mobile integration test (not executed as a repository suite locally). Local Chromium navigation blocked by administrator policy, git clone DNS unavailable, Actions run not returned for earlier commit. Do not claim browser, engine integration or deployment verified.


## SKY-OPEN / T3 — automatic submission ingestion
- Added submissions/inbox, deterministic build collector using the existing ZIP parser and trusted SDK/admission callbacks, generated dist/league-registry.json and embedded public entries in 3D standalone. Invalid ZIPs are isolated with rejection reasons; CI uploads the built site and registry artifact on pushes. Existing simulation and manifests unchanged.
- Browser imports save original ZIP bytes in IndexedDB, revalidate on reload, and merge with the public registry by key. Local storage is origin-specific, not a shared upload backend; explicit GitHub upload link provided. Public deployment depends on hosting the rebuilt output. No new hosting or cross-device synchronization configured.
- Node 22 local audit: exact collector blob 18f291b3426ffad9bdeb7d76b7ef57700afcfbf1 and unchanged ZIP parser verified deterministic scan, accepted ZIP, duplicate/traversal/symlink rejection and missing directory using mock admission. Added CI regressions for directory and browser reload. Full SDK build, actual browser persistence and deployment not verified here (repository clone DNS unavailable); no claim of production completion.


## SKY-DELIVERY / T1 — default objective and visual presentation
- Added engine/delivery.mjs and an explicit delivery option to existing battle replay entry. Default 3D viewer requests the named delivery ruleset; legacy API and ?mode=legacy keep frozen behavior. Neutral virtual destination check-in, cumulative service time inside zone, opponent-independent course, simultaneous/timeout/unavailable draws; one lost flagship is not victory. No new physical weapon, targeting, or combat AI algorithm. Provisional envelope index affects virtual service duration only, not actual aerodynamics, cargo volume or weapons. Existing submitted meshes unchanged.
- Mission events and snapshots feed world-space sea/air rings, state-dependent pulse/color, director destination framing, compact HUD, verdict text and exported match feedback. Renderer cosmetic joint translation order and child mesh inheritance fixed; no changes to aiming decisions. Existing 2D display stays legacy.
- Exact repository sources executed in isolated JS: 17 delivery assertions passed. Final registered expanded Arken/Fronsen pair (15 units, seed 1729): delivery complete at 327.6s, both team states present in all frames; virtual service requirements 16.593/16.849s. Old rule fingerprint a7643482 and golden match 6d12fd9a verified unchanged prior to final delivery-only service adjustment. Renderer JS syntax parsed; full browser/WebGL, screenshot quality, CI and live deployment not verified. No claim of physical performance or aim improvement; deeper noncombat gameplay balance and visual inspection remain open.


## SKY-DELIVERY / T2 — coastal geography and scoring window
- New spectator/coast.mjs generates two seeded, irregular height-field coast meshes (12,800 triangles each), with beaches, hills and rocky slopes. Replaced all destination rings in 3D with depth-tested land geometry, fog, terrain materials, replay-derived stylized ground light/dust and a wider event camera. No imported nation mesh or legacy combat calculation changed. Terrain is cosmetic and does not participate in collision or physical ground damage.
- SKY-DELIVERY 1.1: fictional spawn separation 12,000 → 20,000 game units, common contest window capped at 720 simulated seconds. First completion alone no longer ends the contest; both completions draw regardless of order. A sole completion wins when the other cannot complete or the common window expires. These are provisional game scoring decisions.
- Executed exact repository sources in isolated JS: 26 delivery/terrain assertions passed; legacy constants fingerprint a7643482 and golden match 6d12fd9a preserved. Seed 1729 registered expanded 15-unit match: Arken completed at 480.8s, Fronsen at 501.4s, both-complete draw at 501.4s. Renderer JS syntax checked. Browser test added for two drawn coast meshes; actual WebGL render, screenshot review, CI and deployed site not verified. The ground effect is visual-only; no actual bombardment simulation implemented. Balance across other seeds and designs not established.


## SKY-ART / T2 — host visual review workflow
- Added sdk/art-review.mjs: independent visual measurement, degeneracy/native-scale checks, V2.1 plan-to-mesh region/cue comparison, review status logic bound to exact registration/nation/plan hashes. Does not infer real-world flight performance, change submitted geometry, or modify referee rules.
- Added scripts/art-review.mjs: host-only decisions and separate plan/lock sidecars, public review report. Existing two-file ZIP, registry and match entry unchanged. Build generates standalone review.html with shared exhibition renderer (four common-scale views), public queue, structured feedback and approval/revision drafts. Participant selector shows distinct review status. Approval requires explicit trusted maintainer decision; no automatic approval of agent claims. Repository write access is the trust boundary, not cryptographic identity.
- Regression tests committed under npm run art:test; 19 assertions executed from exact repo code using in-memory/mock filesystem and digest in isolated JS, covering plan mismatch, detached cues, rescaling, degenerate geometry, missing/stale decisions and fallback rejection. Standalone concatenation syntax parsed. Local transfer of exact new source was incomplete; real Node filesystem/hash suite, browser/WebGL, actual device visuals and CI/deployment not verified. Public evidence workflow only; local review intake, reusable host asset catalog, close-ups/pose and match-renderer parity still pending. No changes to game rules or physical weapon/aircraft behavior.


## SKY-VIS / T1 — replay-driven cosmetic assembly
- Audit: existing hull-level HP and subsystem flags, authored mesh/rig hierarchy, cosmetic flap channels, scripted wreck and effects, role-based behavior and abstract coast objective are separate. Full per-part physical dynamics and combat decision redesign not implemented in this stage.
- Added spectator/visual-pose.mjs to compose authored cosmetic rig/legacy transforms, inherit descendant animation, preserve static material batches, and derive display-only flap/decorative signals from recorded pose/time. Existing default SDK signals are preserved unless explicitly supplied a display value. No new gameplay force, damage, targeting, weapon, or control-loss logic. Existing aim values are passed through unchanged.
- Fixed event indexing and director/feed lookup by team plus hull ID, avoiding cross-nation misattribution. Moved effect index cache to WeakMap to keep serialized replay immutable. Existing visual effects and ground objective remain unchanged apart from correct ownership and objective label terminology.
- Exact repository source executed in isolated JavaScript: 83 assertions passed for shared SDK pose parity across five states, dynamic descendants, bounded/deterministic display signals, event identity and nonmutation. Assembled 3D script syntax passed. Full Node/CI and actual WebGL visuals/device performance not verified. No changes to manifests or referee engine. This is a visual integration stage, not completion of the requested combat simulation rewrite.


## SKY-VIS continuation — T1–T3 execution plan
Scope: presentation and host quality verification only; no changes to combat simulation, physical flight forces, attack decisions, weapon release or vulnerability modelling. Existing data-only submissions, replay ownership and frozen referee rules remain intact.
- T1 (in progress): add a shared cosmetic pose inspection helper and host review controls for rest/intermediate/full decorative articulation. Preserve authored hierarchy and a single camera fit across states; compare matrix and SDK geometry, show render-path evidence, retain immutable submission data. Completion requires deterministic tests for pose consistency and unchanged geometry, and browser checks for controls and framing (report unverified checks explicitly).
- T2 (planned): improve reusable presentation infrastructure with a deterministic noncombat exhibition event timeline, neutral visual cues, seek/reset consistency, and explicit event ownership. No simulated attack or flight-control logic. Completion requires event order, seek consistency, resource cleanup tests and visible review.
- T3 (planned): consolidate visual regression captures for the host viewer and spectator, review mobile layout and rendering cost, and export reproducible visual feedback. Completion requires comparable camera/lighting, screenshot review, CI and deployment verification; do not treat syntax checks as rendered quality.

### T1 implementation checkpoint
- Added spectator/review-pose.mjs, three deterministic decorative poses, a shared camera fit over all poses, and vertex-by-vertex SDK/matrix parity measurement. Review workspace renders the same submitted geometry at the same scale across poses; the original manifest remains immutable. Cached per-hull inspection results avoid repeating all pose calculations when switching views. Session WebGL evidence and numeric parity are included in the feedback JSON; no new automatic approval rule.
- Extended existing pose regression: 182 assertions passed against exact repository sources in an isolated JavaScript harness (including prior 83 assertions, fixed-framing containment, deterministic fit, translation parity and unchanged source geometry). Standalone review concatenation parsed successfully. Added mobile browser regression with an abstract decorative fixture for pose control changes, reset image equality, actual WebGL path and feedback download; test source syntax checked but browser execution remains unverified.
- T1 code and isolated tests complete; final browser/CI acceptance pending. T2 and T3 not started. No change to engine/referee, game outcomes, weapon logic, damage or physical dynamics.
