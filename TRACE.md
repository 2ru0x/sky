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
