# SKY development contract
- Read constitution/RULES.md and TRACE.md before changes. Preserve module boundaries and deterministic replay.
- The referee alone owns budgets, simulation state and outcomes. Nation submissions are declarative, isolated, and cannot change the engine.
- Fictional airship league with game combat (SKY-BAT): fleets fight in a shared deterministic game space. Weapons, ballistics, fire control and AI doctrines are game rules with synthetic quantities; do not import real-world weapon data or real aircraft engineering figures.
- Nation designers own arbitrary visual geometry, part IDs, local pivots, hierarchy and material slot semantics. Common engine owns cosmetic articulation, material implementation and rendering. Never reduce geometry to a predetermined silhouette or replace authored meshes with primitives.
- Polygon count / mesh detail is never a gameplay input. In battle, authored extents (times hull.scale) define the hit volume and size-dependent turning, and weapons mount on authored parts/joints. Validate complexity separately from game resource budgets.
- Run tests and report unverified items separately. Never claim an independent opponent submission from fixtures.

- Render ceilings are technical admission limits, never national resources, score inputs, or incentives to reduce authored detail. Do not silently decimate assets. Support craft are optional.
