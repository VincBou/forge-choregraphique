# Repository Guidelines

## Project Structure & Sources

The read-only representation screen is `src/components/RepresentationView.tsx`; its duration and active timeline calculations are in `src/lib/representation.ts`.

This React, TypeScript, and Vite app keeps its editor in `src/App.tsx`, autocomplete and guided tour in `src/components/`, project validation, migration, JSON import and text export in `src/lib/project.ts`, PDF generation in `src/lib/pdf.ts`, and styles in `src/styles.css`. Movement and tour content live in `src/data/mouvements.json` and `src/data/tutoriel.json`; category icons are SVG files in `public/resources/icons/`. `Dockerfile` builds the static site, `compose.yaml` runs it, and `nginx/default.conf` configures the static server and response headers. The FFE source used for guard positions, footwork, combined techniques, and offensive actions is the *Sabre Laser — Livret 1, Cahier technique* PDF (v02.7.2), located beside this repository in the current workspace. Keep lexicon descriptions faithful to the corresponding chapters. Do not commit generated `dist/` files.

Architecture decisions are summarized in `docs/adr/`. When a change establishes, replaces, or retires an architectural or cross-cutting product decision, add the relevant ADR. Record the decision, reason, consequences, and any migration or compatibility impact. Do not add an ADR for routine fixes or implementation details that do not alter a decision.

## Build, Test & Development Commands

- `npm ci` installs the locked dependencies.
- `npm run dev` starts the local Vite server.
- `npm test` runs Vitest and React Testing Library tests.
- `npm run build` type-checks and produces `dist/`.
- `npm run security:audit` checks for high-severity dependency advisories.
- `docker compose up --build` builds and starts the production container on port 8080.

## Coding & Data Conventions

Use two-space indentation, React function components, descriptive camelCase names, and French UI text. Movement records have `nom`, `description`, `categorie` (`main`, `pieds`, or `combine`), and optional suggestion lists `caracteristiques` and `cible`. Show a target field only for a matching movement that defines `cible`; clear its value after the movement becomes ineligible. Keep free entry and combine duplicate suggestions. A combined movement is selected in the hand field and clears the foot field. Defender reactions use separate hand and foot fields, with suggestions filtered by category. Choreographic times include a free multiline description, limited to 5,000 characters, shown in representation and TXT/PDF exports. Fighter action names remain separate from FFE identity details; committing a name on Enter or blur replaces exact attacker and defender matches. Fighter colors are six-digit hex values stored on the fighter; older drafts receive palette defaults. Project metadata, fighters, assistants, and ordered phrase/time sections belong to the local draft. Keep field normalization, limits, strict JSON import checks, migrations and text export in `src/lib/project.ts`. Full project imports use the `forge-choregraphique` version 7 envelope; versions 1 to 6 remain importable. Kata block files have a separate strict schema and append a read-only phrase after explicit fighter mapping. Files are limited to 10 MiB and must be copied from known fields before replacing the draft; a block import never replaces the project. Drafts use `forgechoree.project.v11`, contain at least one phrase, and derive each section start from the previous end. If a project leaves Kata with imported blocks, confirm before permanently converting them to editable phrases. Opposition duration sums only timed phrases containing a started line; choreographic times and empty phrases do not count.

## Testing Guidelines

Cover the representation clock controls, section/action timing boundaries, duration fallback, and paused return to the editor when changing that view.

Place focused `.test.ts` or `.test.tsx` files beside the code they cover. Exercise editor and tour behavior, metadata and participant details, section timing and order, JSON schema rejection and round trips, PDF layouts, import cancellation and storage failure, and text export where affected. Empty phrases stay editable but are omitted from TXT/PDF action tables; movement lines must belong to a phrase. Run `npm test` and `npm run build` for application changes.

## Commits, Pull Requests & Security

Git history uses short English imperative subjects, such as `Add Defender reaction`; no formal prefix is established. PRs should describe user-visible behavior, report relevant checks, and include screenshots for visual changes. Keep `package-lock.json` synchronized with dependency changes. Read `SECURITY.md` before changing rendering, persistence, imports, dependencies, or deployment headers. Render stored and entered values as text, never HTML; validate imported JSON and never execute or interpret file contents. The local draft is unencrypted and must not contain secrets. Keep `.env` files out of version control.
