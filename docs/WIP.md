# Work in progress

[Português do Brasil](pt-BR/WIP.md) · [English](WIP.md) · [Español (Argentina)](es/WIP.md)

Implementation and validation still required in the audited checkout. [Features](FEATURES.md).

| Status | Meaning |
| --- | --- |
| Implemented and validated | Code and observed local or automated evidence support the stated scope. |
| Implemented with validation pending | A real execution path exists and still needs the stated verification. |
| Partially implemented | Part of the intended behavior works, with specific missing behavior. |
| Interface placeholder | The screen or control illustrates a workflow without its operational logic. |
| Planned | The behavior belongs to the approved direction and has no working path today. |
| Abandoned | A superseded direction is excluded from active scope. Git retains its development history. |

Prior integration and editorial prototypes are **abandoned**. The two environments are part of the same standalone application. See the [architecture](ARCHITECTURE.md), [roadmap](ROADMAP.md) and [verification evidence](TESTING.md).

## Application foundation and design

- **Partially implemented** — Input and Output share one application and HTTP server. The authenticated workspace is a fixture-based shell and the catalog lacks its publication pipeline.
- **Partially implemented** — Loading and error states work for selected interactions, including sign-in and version lookup. The Help also shows example states. Scientific request and recovery states need real data operations.
- **Partially implemented** — Global search filters a fixed client-side list of routes and fixtures. Scientific search and access-aware indexing are planned.
- **Partially implemented** — Settings support theme and label preferences in browser storage and show running/published version information. Several settings provide explanatory previews only.
- **Implemented with validation pending** — Broader manual accessibility and assistive-technology verification, including real devices.

## Authentication and authorization

- **Partially implemented** — One administrator account is persisted. Multi-account administrator and regular-user roles are planned. Administrators will be able to add scientific sample records; regular users will have read-only access to records they are authorized to view.
- **Partially implemented** — Backend authorization checks session access to pages. Record-, action-, group- and role-level policy, permission and user management, and account settings are missing. Account settings screens are explanatory.
- **Planned** — Select compatible AutoBoot authentication components or patterns after review. There is no runtime integration or shared account store in MySample. See [architecture](ARCHITECTURE.md).

## Input — Groups

- **Interface placeholder** — Create, edit and rename groups. Forms show descriptions, parent selection and visibility. Save actions are disabled, and none of these fields are persisted or enforced.
- **Partially implemented** — Group listing and local filtering operate on the fictional `Test` fixture. Search and filtering across saved groups are pending.
- **Planned** — Persist nested groups, move samples, configure group-specific templates and support safe deletion or archival. The only default example is the explicitly fictional Test group.

## Input — Scientific sample records

- **Interface placeholder** — Create and edit samples. The creation form requires selecting a group before enabling its fields, but submit is disabled and the backend has no group validation endpoint.
- **Planned** — Let administrators add scientific sample records. Regular users may only view records authorized for them; enforce these permissions in backend operations.
- **Interface placeholder** — Metadata, author, date, human-readable code and UID are demonstrated on a static fixture. No permanent identity is issued and there is no author/date management.
- **Partially implemented** — Local fixture filtering and contextual links to calculations, labels, characterizations and files. Search across saved records and real record context are pending.
- **Planned** — Persist scientific documentation and metadata. Add transactional permanent identity, independent identities for duplicates, revision history and archival.
- **Planned** — Start with a SQLite sample index containing only a searchable metadata subset, such as NanoID, sample name and selected search fields. Keep the index separate from full scientific records and attachments.

## Scientific editor

- **Planned** — Suggest rewrites for sample and portion notes for author review.
- **Planned** — Translate records automatically while preserving source text and scientific notation.
- **Partially implemented** — The generic demonstration starts with an empty text area. Text is temporary. The formatting toolbar and reusable-section dialog illustrate the intended interface.
- **Interface placeholder** — Toolbar actions for headings, formatting, tables, equations, figures, code and references. Scientific attachment and reusable content controls have no save or upload path.
- **Planned** — Rich text, Markdown support or export, working formatting, tables, mathematical equations, chemical formulas, images, scientific figures, code blocks, references and citations, internal links, scientific attachments, reusable blocks, embedded scientific components, autosave and revisions.

## Templates and reusable sections

- **Interface placeholder** — A generic sample template and additional categories are listed. Template configuration and insertion dialogs have disabled save, duplicate or insert actions.
- **Planned** — Store templates and reusable sections, validate their structure, and apply them explicitly. A generic record starts clean and optional sections are added on demand.

## Scientific tools and physical validation

- **Partially implemented** — The reagent calculator parses chemical formulas for molar mass. Manual molar-mass overrides and batch scaling calculate reagent mass from stoichiometric ratios and purity on a 1 mol, 100% purity basis. Results are not persisted and worksheets cannot be saved.
- **Planned** — Extend calculations with scientific units and broader formula evaluation, reuse the calculator worksheet in sample record templates.
- **Implemented with validation pending** — The printed label fit a 1.5 mL Eppendorf tube. Verify other sizes, alignment, discovery, firmware and transport errors on the NIIMBOT D11-H.
- **Interface placeholder** — Scan opens the camera/file/UID dialog. Camera and file controls are disabled and UID lookup has no backend.
- **Interface placeholder** — Characterization, derived-sample and scientific file screens. Creation, relationship validation and file access require scientific persistence.

## Output — Catalog and operations

- **Interface placeholder** — Catalog route, empty listing, disabled search/filter controls and generic record preview without private fixture identifiers. No authorized scientific content is published today.
- **Planned** — Explicit publication and revocation, authorized search, actual record presentation and downloads. Use the same backend, database, storage and permission policy as Input.
- **Implemented with validation pending** — End-to-end signed update and rollback on the intended host, including state backup and recovery.
- **Planned** — Approved ColdLab deployment and HTTPS cutover.
