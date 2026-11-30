# MySample development

Communicate with the researcher in Brazilian Portuguese. Use English for source, technical identifiers, architecture diagrams and commits. The active scope covers discovery and the local Astro application shell. Preserve external projects and their history independently. Scope ai-memory records to MySample. Run browser tests and inspect the diff before committing. The researcher must approve further phases and any ColdLab deployment.

## Localization

Keep all user-facing text and documentation current in Brazilian Portuguese (`pt-BR`), English (`en`), and Argentine Spanish (`es-AR`, served at `/es/`) in the same change. Use the `localization` subagent defined in [its project configuration](.codex/agents/localization.toml) whenever a change adds or updates user-facing copy. Review shared translation keys, translated route and link behavior, and locale-specific accessibility text. Run the browser suite before completing the change. Keep scientific identifiers, technical symbols, source code, architecture diagrams and Git commit messages in English.


## Help and release agents

Use [help_ui](.codex/agents/help-ui.toml) to update contextual help and the Help center whenever a user-facing workflow changes. Explain actual actions, outcomes and known limits. Add a Mermaid diagram where it clarifies a process or relationship. Use English technical identifiers inside diagrams and provide the surrounding explanation in pt-BR, en and es-AR.

Use [tester](.codex/agents/tester.toml) for independent browser, release and Quadlet verification. Use [readme_maintainer](.codex/agents/readme-maintainer.toml) after implementation and verification for public-facing documentation changes.
