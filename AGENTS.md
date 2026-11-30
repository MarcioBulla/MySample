# MySample development

Communicate with the researcher in Brazilian Portuguese. Use English for source, technical identifiers, architecture diagrams and commits. The active scope covers discovery and the local Astro application shell. Preserve external projects and their history independently. Scope ai-memory records to MySample. Run browser tests and inspect the diff before committing. The researcher must approve further phases and any ColdLab deployment.

## Localization

Keep all user-facing text and documentation current in Brazilian Portuguese (`pt-BR`), English (`en`), and Argentine Spanish (`es-AR`, served at `/es/`) in the same change. Use the `localization` subagent defined in [its project configuration](.codex/agents/localization.toml) whenever a change adds or updates user-facing copy. Review shared translation keys, translated route and link behavior, and locale-specific accessibility text. Run the browser suite before completing the change. Keep scientific identifiers, technical symbols, source code, architecture diagrams and Git commit messages in English.

## Project context and history

Use the ai-memory scope `workspace=default`, `project=MySample`. This checkout contains the standalone MySample Astro application. Keep deployment work separate from local validation.

- MySample started as an independent Astro and TypeScript application for scientific records. The initial interface used fictional data and reserved `mysample.marciobulla.com`. Authentication, a scientific database and record persistence are separate future phases. Sources in ai-memory are `decisions/standalone-astro.md` and `project/phase-1-review.md`.
- GitHub hosts the active repository. The first authorized static release used the shared ColdLab Sites Nginx on loopback port 18082 and the restricted SSH publisher. Sources are `project/forgejo-origin.md`, `project/coldlab-registration.md` and `project/first-static-release.md`.
- Preserve pt-BR at `/`, en at `/en/`, and es-AR at `/es/`. The `localization` subagent uses Luna with medium reasoning. Source is `decisions/trilingual-localization.md`.
- The Tabulator reagent grid and the Eppendorf gallery were added in `9b68121`. The label simulator uses `Label.zip` as a reference and preserves `/print` as a compatibility route. Source is `project/tools-and-label-gallery.md`. Later Git checkpoints include Bluetooth and PDF printing in `dd3bf97` and local label preferences in `2b362c2`. Hardware behavior still needs validation on the D11-H.
- The current migration follows MQTT Trust Gateway's rootless Podman approach. The dedicated `mysample` pod runs `mysample-web` on `127.0.0.1:18085`, with HTTPS provided by the existing external proxy after an authorized route change. Follow `docs/QUADLET.md`. Review `docs/ARCHITECTURE.md`, `docs/WIP.md` and `docs/ROADMAP.md` before changing scientific workflows.
- Intended authorization model: administrators can add scientific sample records. Regular users have read-only access to records they are authorized to view. This model is planned and must not be described as implemented until backend authorization and its validation are complete.

## Help and release agents

Use [help_ui](.codex/agents/help-ui.toml) to update contextual help and the Help center whenever a user-facing workflow changes. Explain actual actions, outcomes and known limits. Add a Mermaid diagram where it clarifies a process or relationship. Use English technical identifiers inside diagrams and provide the surrounding explanation in pt-BR, en and es-AR.

Use [tester](.codex/agents/tester.toml) for independent browser, release and Quadlet verification. Use [readme_maintainer](.codex/agents/readme-maintainer.toml) after implementation and verification for public-facing documentation changes.
