# PoseWear 3.0 Fusion Architecture

Status: implementation branch `v3.0-dev` · architecture baseline

## Product direction

Evolve the existing PoseWear product into a professional visual-creation workspace by integrating selected capabilities and data structures from `anhao/ai-pose-gallery-zh`. This is an additive evolution, not a rewrite and not a replacement of the production branch.

The existing PoseWear application remains the runtime shell: a static HTML/CSS/vanilla-JS application with a mature 12-collection catalog, floating generation tray, full studio, infinite canvas, generation history, provider adapters, and ComfyUI/local-engine support. The gallery source is a separate React 19 + TypeScript + Vite application with character cards, localized catalogs, a four-library composition workflow, and native ComfyUI nodes. These applications are not drop-in compatible.

## Non-negotiable engineering constraints

1. Keep `main` unchanged during development; all work lands on `v3.0-dev` first.
2. Preserve existing localStorage keys and IndexedDB schemas. In particular, do not rename `wbCfg`, `wbSel`, `wbRecipes`, `wbCanvas`, or the `lk-studio` history database.
3. Preserve the existing image-provider protocol and local-engine adapters. New reference types must use the same generation pipeline rather than create a second generator.
4. Keep the current PoseWear static runtime/build/deploy pipeline. Do not introduce React/Vite into the root application as a prerequisite for the first integration milestone.
5. Treat code and media licensing separately. MIT code licensing does not grant rights to redistribute images or datasets. Character-card image assets and source-specific datasets must remain source-linked or user-imported unless their individual redistribution terms are verified.
6. Never import source API keys, secrets, personal browser data, or generated private assets.
7. Maintain existing safety defaults and age-gated catalog behavior.

## Capability mapping

| Capability | Existing PoseWear | Gallery source | Fusion direction |
|---|---|---|---|
| Reference collections | 12 collections | character / pose / costume / portrait | Unified catalog metadata and consistent reference objects |
| Character identity | prompt presets and saved recipes | 1,000 character cards / roster metadata | Character profile as a first-class reusable studio reference |
| Pose / depth | pose and depth catalogs, angle matching | pose/depth picker and ComfyUI nodes | Reuse PoseWear pose/depth records; map gallery metadata where compatible |
| Outfit / portrait | costume, anime, dynasty, portrait, hair | costume and portrait catalogs | Preserve existing collections; add source-aware import/selection |
| Composition | infinite canvas, sticky art-direction notes, output node | three-in-one recipe composer | Make character profile + pose + outfit a reusable canvas recipe |
| Image generation | shared provider pipeline and local ComfyUI | multi-provider React studio | Keep PoseWear generator as the sole generation runtime |
| History | IndexedDB history | IndexedDB generation state | Keep PoseWear history schema; add recipe/source metadata only additively |
| ComfyUI | local engine adapter and workflow support | native nodes and workflow templates | Integrate compatible node/workflow assets after dependency and license review |

## Target information model

A normalized reference should carry:
- `id`: stable source-qualified identifier
- `kind`: `character`, `pose`, `depth`, `costume`, `portrait`, `hair`, `scene`, or `other`
- `source`: origin repository/catalog
- `title` and optional localized labels
- `previewUrl` and optional `originalUrl`
- `promptZh` / `promptEn` when available
- `license` / `attribution` / `redistribution` metadata
- `selectedAngle` and source-specific metadata when relevant

Adapters must normalize source records without silently rewriting original IDs or image URLs.

## Delivery sequence

### Phase 0 — Baseline and safe development lane
- Confirm the fork, permissions, default branch, build system, and current project architecture.
- Create the isolated `v3.0-dev` branch.
- Record architecture, compatibility boundaries, and data/licensing rules.

### Phase 1 — Character profile bridge (implementation started)
- Inspected the source gallery's `CharacterCardItem` schema and `data/character-roster.json` shape.
- Added `src/character-bridge.js`: a searchable, category-filtered local character library with JSON import preview/confirmation, bounded fields, duplicate replacement, export backup, deletion, and local-only storage.
- Supports the source's Chinese roster fields and common English aliases; known under-18 profiles are rejected.
- Extended normalized character identity with structured face shape/features, eyes, skin tone, body type, makeup, and distinguishing marks (Chinese and English aliases). These attributes are folded into the existing prompt brief, with per-field and total-length bounds; no image or biometric data is inferred or uploaded.
- Added a reset action for the active profile and connected the profile identity/description to the existing PoseWear prompt builder; no second generation pipeline is introduced.
- Character identity and description are persisted in `wbRecipes` exports/imports so saved recipes retain the selected character.
- Added five-language UI translations and included the bridge in both the build fingerprint manifest and service-worker precache. A build regression would have caught this integration omission; it is now fixed.
- Hardened profile merging: duplicate updates move to the newest position, the 100-profile storage cap is disclosed before confirmation, and the 1,000-record batch cap is counted accurately.
- Hardened age screening for numeric ages and explicit underage labels; deleting the active profile also resets the studio identity.
- Expanded `tests/character-bridge-regressions.mjs` for duplicate refresh, storage/batch limits, numeric ages, and underage labels. The bridge logic was executed in an isolated JavaScript runtime and all seven targeted checks passed. GitHub Actions currently reports zero runs, so the full Node/Playwright offline suite remains unverified.
- Image files are intentionally not copied or bundled; source image redistribution rights remain unverified.

### Phase 2 — Unified creative references
- Normalize selected pose/depth/costume/portrait references into a shared recipe format.
- Preserve angle selection, source attribution, and prompt language.
- Reuse existing studio slots and canvas nodes.

### Phase 3 — Director workspace
- Added a dedicated `Director Studio` modal and client module, opened from the reference-canvas header without replacing the existing infinite canvas.
- Added local-first project management with multiple projects, scenes and shot lists; project/scene/shot CRUD; duplicate-shot workflow; autosave; JSON import/export; and bounded project storage (20 projects, 50 scenes and 200 shots per project).
- Added shot direction fields for shot size, camera angle, focal-length language, pose, action/emotion and director notes.
- Added a project-level continuity bible for character identity, outfit/accessories, palette and lighting. The active shot brief combines the project, continuity bible, scene and shot specifications into a bounded prompt.
- Connected the existing local character-profile library: saved character profiles can be imported into the project's continuity bible, including structured appearance details and palette when present.
- Connected `WB.applyDirectorShot()` so a director shot brief is appended to the current generation prompt, preserving existing user edits and refusing changes while a generation batch is running.
- Added responsive desktop/mobile styling and included the module in the fingerprinted client assets and service-worker precache list.
- Added offline regression coverage for project normalization, shot-prompt composition, input bounds, HTML integration, script order and build asset registration. Static syntax and helper-level checks have passed; a full Playwright browser run and production build are still pending.
- Existing infinite-canvas notes, generation history and recipes remain separate; Director Studio does not overwrite them.

### Phase 4 — ComfyUI and model orchestration
- Reviewed the source gallery's ComfyUI node/workflow assets and PoseWear's existing local-engine adapter.
- Retained the optional three-reference Qwen Image Edit 2509 API workflow using ComfyUI's native `TextEncodeQwenImageEditPlus` node; the adapter uploads each reference sequentially into numbered `PoseWear Image 1..3` slots and keeps the existing single generation pipeline.
- Added semantic reference-role propagation from the studio's grouped selections through the image provider to the loopback ComfyUI bridge (`reference_roles[]`).
- Qwen workflow slots now declare `_meta.role` (`person`, `garment`, `pose`); the local engine rejects missing or mismatched role metadata with HTTP 422 before uploading any images. Older custom workflows without role metadata retain their numbered-slot behavior.
- Added regression cases for correct order, missing role metadata, and swapped person/garment inputs; the tests assert invalid requests make no upload calls.
- Documented the exact Qwen preset contract: one person image, one garment image, one pose image; extra/duplicate references require a different custom workflow.
- Official ComfyUI documentation confirms the node accepts up to three optional images. See the upstream [node reference](https://github.com/Comfy-Org/embedded-docs/blob/main/comfyui_embedded_docs/docs/TextEncodeQwenImageEditPlus/en.md) and [2509 workflow template](https://github.com/Comfy-Org/workflow_templates/blob/main/templates/image_qwen_image_edit_2509.json).
- Remaining: run the complete local-engine regression suite against the Node preview server and a real ComfyUI instance with the required model files. This environment has not demonstrated either runtime integration yet.
- Keep provider credentials local and never commit secrets.

### Phase 5 — Quality, release, and deployment
- Run offline regression first, then browser/provider-mocked tests.
- Verify CSP, asset origins, responsive behavior, accessibility, and local-engine flows.
- Publish a release candidate from the development branch only after review.

## First implementation milestone acceptance criteria

- Existing PoseWear startup, catalog navigation, floating tray, full studio, canvas, and history remain functional.
- Character-profile metadata can be imported/previewed without fetching or redistributing restricted image files.
- A selected profile can be added to an existing studio recipe and influences the generated prompt.
- Import errors are actionable; malformed or oversized JSON is rejected safely.
- No API key or user-uploaded image is persisted to the repository.
- Regression results are recorded before any production deployment.

## Current branch baseline

- Base branch: `main`
- Development branch: `v3.0-dev`
- Runtime shell: Python build + static HTML/CSS/vanilla JS
- Source gallery: React 19 + TypeScript + Vite
- Production deployment is intentionally out of scope for this branch until explicit release validation.
