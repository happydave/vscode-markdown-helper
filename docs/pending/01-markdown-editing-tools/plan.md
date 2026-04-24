# Feature Plan: md-helper VS Code Extension — Initial Implementation

## Objective

Create a working VS Code extension that registers AI-invocable markdown editing tools, builds a system prompt block from tool descriptions, and provides core functionality for heading renumbering, table formatting, link validation, task list toggling, heading promotion/demotion, and table insertion — all operating on files by filename parameter. The extension addresses pain points with existing tooling when editing large markdown files (500+ lines), particularly operations like adding or renumbering sections that should be straightforward but are error-prone.

## Invariants & Hard Constraints

- Every tool MUST accept a `filename` parameter (relative to workspace root) as its primary input
- All operations modify files directly on disk; no reliance on the active editor selection
- The extension MUST install, activate, and register all tools without errors in a clean VS Code environment
- Tool descriptions MUST be assembled into a single system prompt block consumable by AI function calling
- Invalid configuration values MUST be ignored gracefully with no crash or error dialog to the user
- Each tool module's core logic MUST have corresponding unit tests that cover the happy path and at least one failure mode
- All file writes MUST use atomic write semantics (write to temporary location, then rename) via `vscode.workspace.fs` to prevent data loss on failure
- Line numbers in all tool parameters are **1-indexed** to match user expectations and VS Code's UI display

### File Write Strategy

All tools follow a consistent read-manipulate-write lifecycle:

1. **Read**: Load the target file's full contents into memory using `vscode.workspace.fs.readFile`
2. **Parse & Manipulate**: Perform all edits on the in-memory content (line-by-line operations, string transformations) — no partial writes occur during this phase
3. **Diff Verification**: A shared utility function computes a diff between original and modified content, returning a summary of changes (lines added, removed, modified). This is logged to the output channel for transparency and provides verifiable evidence that edits were applied correctly
4. **Atomic Write**: Write the full in-memory content to a temporary file in the same directory as the target, then use `vscode.workspace.fs.rename` to atomically replace the original. On failure at any step, the original file is never corrupted

This approach directly addresses large-file editing pain points: no partial writes, easy change verification, and clean rollback on failure.

## Required Behaviors & Verifications

### Extension Lifecycle

- `extension.ts` serves as the VS Code extension entry point, exporting `activate` and `deactivate` functions
- On activation: load settings from VS Code configuration, register all tools as AI function definitions via the appropriate contribution mechanism, initialize output channel for logging
- On deactivation: clean up any registered resources, close output channel subscriptions

### Tool Registry & System Prompt Builder

- A centralized registry collects tool definitions (name, description, parameters) in a single module
- Each tool definition follows a consistent shape suitable for AI function calling: unique name string, human-readable description string, parameter schema with types and required fields
- The system prompt builder assembles all registered tool descriptions into a concise guidance block that can be injected into an AI conversation's system message
- New tools are registered by importing their module and adding to the registry; no changes to the prompt builder are needed
- **Investigation item**: The specific VS Code API or contribution point for exposing custom tools to Copilot Chat is not yet determined. The implementation should investigate available APIs (e.g., chat provider contributions, custom tool registration) during scaffolding. This is a known unknown that must be resolved before the extension can function end-to-end.

### Tool: `md-heading-renumber`

- Scans the target file for markdown headings (lines starting with one or more `#` characters)
- Renames all headings to restore sequential order **per parent heading** — numbering resets at each new parent. For example, H3s under the first H2 become 1, 2, 3; H3s under the second H2 restart at 1, 2, ...
- Preserves the original heading text content; only modifies the numeric prefix
- Handles edge cases: headings with trailing numbers already present, mixed heading levels, empty documents

### Tool: `md-table-format`

- Identifies markdown tables in the target file (blocks of lines separated by `|` delimiters with an optional separator row)
- Aligns column content within each table for readability by computing maximum column width per table and padding accordingly
- Preserves the original cell content; only modifies whitespace alignment
- Handles edge cases: nested pipes in tables, tables with empty cells, malformed tables (leave unchanged without error)

### Tool: `md-link-validate`

- Scans the target file for internal markdown links (both inline `[text](path)` and reference-style `[text][ref]`)
- Validates that referenced relative paths resolve to existing files within **any workspace root** (supports multi-root workspaces by checking all roots)
- Validates anchor references (`#section-name`) against heading slugs in the same file, using GitHub Flavored Markdown slug conventions: lowercase, spaces converted to hyphens, removal of non-alphanumeric characters except hyphens and underscores, collapse of consecutive hyphens
- Reports findings as a list of issues (broken links, missing anchors) via the output channel; does not modify the source file
- External URL validation is explicitly out of scope

### Tool: `md-tasklist-toggle`

- Accepts an optional **1-indexed** line number parameter; when provided, toggles only that specific task list item's completion state
- When no line number is provided, operates on all task list items in the document
- Toggles between `- [ ]` (unchecked) and `- [x]` (checked) prefixes
- Handles edge cases: lines that look like task lists but are not (e.g., inside code blocks), mixed indentation

### Tool: `md-heading-promote` / `md-heading-demote`

- Accepts a **1-indexed** line number parameter to identify the target heading
- Promote: removes one leading `#` from the heading; demote: adds one leading `#`
- Validates that the operation is legal (e.g., promote on an H1 produces no change or a warning; demote on a non-heading line is ignored gracefully)
- Handles edge cases: lines that are not headings, headings at boundary levels

### Tool: `md-insert-table`

- Accepts parameters for rows (integer ≥ 1), columns (integer ≥ 1), optional position (**1-indexed** line number), and optional header row flag (default `true`)
- Generates a valid markdown table with the requested dimensions, including a separator row; if headers are enabled, the first row contains placeholder column names (`Column 1`, `Column 2`, ...)
- Defaults to appending at end of file when no position is specified
- **File creation**: By default, returns an error if the target file does not exist. An optional `createIfMissing` parameter can override this behavior (creates a new file with just the table)

### Configuration

- Setting `md-helper.openFilesAfterEdit` (boolean, default `true`): when enabled, opens edited files in editor tabs after operations complete
- Settings schema is defined in `package.json` with proper types and defaults; invalid values fall back to defaults without error or dialog

### Config Module (`src/config.ts`)

- Loads VS Code settings from the extension context on activation
- Validates setting values against allowed ranges/types (e.g., boolean for `openFilesAfterEdit`, string enum for log level)
- Provides a centralized getter function that returns validated settings with defaults applied — all tool modules and the extension lifecycle call this single source of truth rather than reading VS Code configuration directly

### Packaging

- `package.json` includes all required VS Code extension fields: `name`, `version`, `engines.vscode`, `activationEvents` (or `activationHooks`), `main` entry point
- `contributes` section registers tool definitions as AI function contributions and exposes settings under the `md-helper.` namespace
- Extension is packagable with `vsce package` without errors or warnings
- No blocking operations during activation; all tool registration is synchronous and lightweight

### Testing

- Each tool module has a corresponding test file under `test/tools/` mirroring the source structure
- Tests verify core logic in isolation using mock file content strings (no filesystem dependency for unit tests)
- At minimum, each tool's test suite covers: one happy path with valid input and one failure mode or edge case
- The shared diff utility is tested independently to ensure it correctly reports lines added, removed, and modified

### Output Channel Reporting

- A dedicated output channel (named `md-helper`) is created on activation and cleaned up on deactivation
- All tools log execution events to this channel at the configured log level
- `md-link-validate` reports its findings as a structured list of issues (file path, line number, link text, issue type: broken-file or missing-anchor) via the output channel; it does not modify the source file

## Edge Cases & Required Error Responses

- **File not found**: Tools that modify files return a clear error message indicating the file does not exist; `md-insert-table` respects the `createIfMissing` flag for explicit creation
- **Invalid line number**: When a tool accepts a 1-indexed line parameter and receives a value of zero, negative, or exceeding document length, it returns an error without modifying anything
- **Malformed markdown tables**: `md-table-format` skips malformed tables silently rather than crashing or producing garbled output
- **Non-markdown files**: Tools invoked on non-.md files return a clear error indicating unsupported file type
- **Permission errors**: If a file cannot be written due to filesystem permissions, the tool returns an error message describing the failure and leaves the original file untouched (atomic write guarantees)
- **Multi-root workspace link resolution**: `md-link-validate` checks all workspace roots when resolving relative paths; if a path doesn't resolve in any root, it is reported as broken

## Non-Functional Constraints

- The extension should activate within a reasonable time; avoid blocking operations during activation
- Output channel logging provides visibility into tool execution for debugging without impacting user experience at default log level
- The system prompt block should be concise enough to fit comfortably in typical AI context windows while remaining complete and unambiguous

## Development Environment

- Node.js, npm, TypeScript, jest, and vsce are **not installed on the host workstation**. All development tooling runs inside a Docker container based on `node:lts-alpine`.
- A `Dockerfile.dev` installs the required tools globally (`vsce`, `jest`, `typescript`) and exposes `/workspace` as a volume mount.
- A `Makefile` provides targets for all common tasks — `install`, `compile`, `watch`, `test`, `lint`, `package`, `clean` — each executing via `docker run --rm -v $(shell pwd):/workspace -w /workspace node:lts-alpine`.
- The AI must generate these files (Dockerfile.dev, Makefile) as part of scaffolding and assume all commands are invoked through the Makefile targets, not directly on the host.

## Data & State Changes

- Files on disk are modified in-place by tools that perform edits (heading renumber, table format, task list toggle, heading promote/demote, insert table)
- The `md-link-validate` tool reads files but does not modify them; results are reported via the output channel only
- Extension settings are stored in VS Code's standard configuration storage

## Explicit AI Freedom

The AI has full discretion over:

- Choice of testing framework and assertion library within the TypeScript/Node.js ecosystem
- File and directory organization within the stated source structure
- Naming conventions for internal variables, helper functions, and private members
- Internal code structure, helper extraction, and optimization strategies
- Exact error message phrasing (as long as intent is clear)
- Implementation approach for markdown parsing (regex-based, AST-based, or library-assisted) provided the behavior matches specifications
- Build tooling and packaging configuration within the VS Code extension ecosystem

## Dependencies & Context

This feature originates from ticket `docs/pending/01-markdown-editing-tools/ticket.md`. The concept derives from a tool injection pattern documented in the lmstudio-for-copilot workspace (reference: token-budget-heuristic), adapted for markdown-specific editing tasks.

## Known Unknowns

- **AI function calling API**: The specific VS Code API or contribution point for exposing custom tools to Copilot Chat is not yet determined. This must be investigated during scaffolding — possible approaches include chat provider contributions, custom tool registration APIs, or other extension mechanisms. Resolution of this item is a prerequisite for end-to-end functionality but does not block scaffolding or tool implementation work.
