# Title: md-helper VS Code Extension — AI Markdown Editing Tools

## Description

Create the `md-helper` VS Code extension — a set of AI-invocable tools for common markdown editing tasks. Each tool accepts a filename as input and operates on that file directly, rather than being restricted to the active document in VS Code. After operations, files may optionally be opened in an editor tab for review, but this is not required. The tools are described in the system prompt so the AI model can invoke them natively during conversations.

## Proposed Changes

- Scaffold VS Code extension project (TypeScript, `@types/vscode`, `vsce` packaging)
- Define markdown-specific tool registry with descriptions suitable for AI function calling
- Implement core tools: heading renumbering, table formatting/alignment, link validation (internal only), task list toggle, heading promote/demote, insert table — all accepting a filename parameter
- Build system prompt builder that assembles tool descriptions into a concise guidance block
- Configure extension: settings schema, contribution points, output channel logging

## Markdown Tools (Sketch)

Each tool accepts a `filename` parameter (relative to the workspace root). All operations modify files on disk.

- **`md-heading-renumber`** — Renumber all headings in a document to restore sequential order after manual edits
- **`md-table-format`** — Align and format table columns for readability
- **`md-link-validate`** — Check internal links (anchors, relative paths) within the file; report broken references. External URL validation is not supported.
- **`md-tasklist-toggle`** — Toggle task list item completion state at a specified line number or across the entire document
- **`md-heading-promote` / `md-heading-demote`** — Promote or demote heading level at a specified line number
- **`md-insert-table`** — Insert a new markdown table with configurable rows/columns at a specified position

## Configuration Outline

Key settings to expose in `package.json`:

- **`md-helper.openFilesAfterEdit`** — Boolean, default `true`. Whether to open edited files in editor tabs after operations (optional convenience)

## File Structure (Expected)

```
src/
  extension.ts          — VS Code extension entry point, activate/deactivate
  tools/
    registry.ts         — Tool definition registry and system prompt builder
    heading.ts          — Heading renumber/promote/demote logic
    table.ts            — Table formatting and insertion logic
    links.ts            — Link validation logic (internal only)
    tasklist.ts         — Task list toggle logic
  config.ts             — Settings schema and validation
test/
  tools/                — Unit tests for each tool module
package.json            — Extension manifest, contribution points, settings schema
README.md               — Usage documentation
```

## Acceptance Criteria

### Extension Lifecycle & Registration
- [ ] Extension installs and activates in VS Code without errors or warnings
- [ ] All six markdown tools are registered as AI-invocable function definitions (via `@vscode/extension-telemetry` or the appropriate contribution point)
- [ ] Each tool definition includes a unique name, human-readable description, and parameter schema suitable for AI function calling
- [ ] Tool descriptions are assembled into a single system prompt block by the registry module

### Core Functionality — Per Tool
- [ ] `md-heading-renumber`: Scans headings across all levels, restores sequential numbering per level (H1s → 1,2,3; H2s under each H1 → 1,2,3; etc.), preserves heading text content
- [ ] `md-table-format`: Identifies markdown tables, aligns column widths within each table independently, preserves cell content and original whitespace outside alignment changes
- [ ] `md-link-validate`: Validates internal relative file links against workspace root, validates anchor references against heading slugs in the same file, reports issues via output channel without modifying source
- [ ] `md-tasklist-toggle`: Toggles `- [ ]` ↔ `- [x]` at a specified line number or across all task items when no line is given; skips task-like lines inside code blocks
- [ ] `md-heading-promote` / `md-heading-demote`: Adds/removes one leading `#` at the specified line; handles boundary cases (promoting H1, demoting non-headings) gracefully without error
- [ ] `md-insert-table`: Generates a valid markdown table with configurable rows/columns at an optional position; defaults to appending at end of file

### Error Handling & Edge Cases
- [ ] Non-existent target files produce a clear error message (no crash)
- [ ] Invalid line numbers (negative, zero, exceeding document length) return descriptive errors without modifying the file
- [ ] Malformed markdown tables are skipped silently by `md-table-format` rather than producing garbled output
- [ ] Non-.md files invoked with any tool produce a clear unsupported-file-type error
- [ ] Invalid configuration values fall back to defaults gracefully (no crash, no error dialog)

### Configuration & Logging
- [ ] Setting `md-helper.openFilesAfterEdit` (boolean, default `true`) controls whether edited files are opened in editor tabs after operations
- [ ] Output channel logging provides visibility into tool execution; invalid log levels fall back to a sensible default
- [ ] Settings schema is defined in `package.json` with proper types and defaults

### Testing & Quality
- [ ] Each tool module has corresponding unit tests under `test/tools/` mirroring the source structure
- [ ] Tests verify core logic using mock file content strings (no filesystem dependency)
- [ ] At minimum, each tool's test suite covers: one happy path and one failure mode or edge case

### Packaging
- [ ] Extension is packaged with `vsce` (or equivalent) without errors
- [ ] `package.json` includes all required fields: name, version, engines.vscode, activationEvents, contributes section with commands/tool definitions

## Source

Concept derived from the tool injection pattern documented in `docs/pending/06-token-budget-heuristic` (lmstudio-for-copilot workspace), adapted for markdown-specific editing tasks rather than file operations.
