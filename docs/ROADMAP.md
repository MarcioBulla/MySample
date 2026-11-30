# Development roadmap

[Português do Brasil](pt-BR/ROADMAP.md) · [English](ROADMAP.md) · [Español (Argentina)](es/ROADMAP.md)

Each phase requires researcher approval. The [feature list](FEATURES.md) and [WIP list](WIP.md) describe the current implementation and remaining work.

| Sequence | Scope | Acceptance evidence |
| --- | --- | --- |
| 1. Identity and access | Add administrator and regular-user roles, account management and a shared backend policy. Evaluate selective reuse of compatible AutoBoot code or design patterns locally. | Role and permission tests cover allowed and denied operations, account lifecycle, session revocation and recovery. |
| 2. Scientific data | Add the schema and workspace APIs for private groups, samples, metadata, identities, movement and archival. Keep the initial dataset limited to the explicitly fictional Test fixture where demo data is enabled. | Authorized create/edit/move/archive, transactional UID issuance, persistence across restart, and backup/restore tests. |
| 3. Editor and reusable content | Keep a clean generic editor. Add optional blocks, templates, attachments, autosave, revisions, characterizations and genealogy in increments. | Round-trip editing and restore tests, attachment integrity and access checks, and acyclic genealogy. |
| 4. Scientific tools | Add verified formulas and units, scanner decoding and UID lookup. Validate print dimensions and device behavior with the physical D11-H. | Calculation fixtures with expected results, camera and image scanning with known labels, and measured print samples. |
| 5. Catalog | Add explicit publication, approved projections, search and authorized downloads. Handle dependent records and revocation. | Browser and backend checks confirm private data stays private and approved content can be found and revoked. |
| 6. Operations | Review signed updates, state backups, recovery and the authorized ColdLab HTTPS cutover. | Isolated restore and rollback, local and HTTPS health checks, and researcher approval before changing the route. |

[Architecture](ARCHITECTURE.md) · [Verification](TESTING.md)
