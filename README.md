# Markdown Helper — VS Code Extension

AI-invocable tools for common markdown editing tasks in VS Code. Each tool accepts a filename as input and operates on that file directly, rather than being restricted to the active document selection.

## Features

### Tools

| Tool | Description | Parameters |
|---|---|---|
| `md-heading-renumber` | Renumber all headings sequentially per parent heading | `filename` |
| `md-table-format` | Align and format table columns for readability | `filename` |
| `md-link-validate` | Check internal links (anchors, relative paths) — reports via output channel | `filename` |
| `md-tasklist-toggle` | Toggle task list item completion state at a line or across the document | `filename`, `lineNumber` (optional) |
| `md-heading-promote` | Promote heading level (remove one leading `#`) | `filename`, `lineNumber` |
| `md-heading-demote` | Demote heading level (add one leading `#`) | `filename`, `lineNumber` |
| `md-insert-table` | Insert a new markdown table with configurable rows/columns | `filename`, `rows`, `columns`, `position` (optional), `hasHeader` (optional) |

### Common Parameters

- **`filename`** (string, required): Path to the target markdown file, relative to workspace root.
- **`lineNumber`** (integer, optional): 1-indexed line number for operations targeting a specific line.

## Configuration

| Setting | Type | Default | Description |
|---|---|---|---|
| `md-helper.openFilesAfterEdit` | boolean | `true` | Open edited files in editor tabs after operations |

## Installation

1. Build the extension using Docker:
   ```bash
   make install    # Install dependencies
   make compile    # Compile TypeScript
   make package    # Create .vsix package
   ```

2. Install the `.vsix` file in VS Code via **Extensions: Install from VSIX...** command, or drag and drop it into the Extensions view.

## Development

All build tooling runs inside Docker containers. You only need Docker and Make on your workstation.

| Command | Description |
|---|---|
| `make install` | Install dependencies (via Docker) |
| `make compile` | Compile TypeScript |
| `make watch` | Continuous rebuild in watch mode |
| `make test` | Run unit tests |
| `make package` | Build VSIX package |
| `make clean` | Remove build artifacts |

## Architecture

```
src/
  extension.ts          — VS Code extension entry point, activate/deactivate
  config.ts             — Settings schema and validation
  tools/
    registry.ts         — Tool definition registry and system prompt builder
    heading.ts          — Heading renumber/promote/demote logic
    table.ts            — Table formatting and insertion logic
    links.ts            — Link validation logic (internal only)
    tasklist.ts         — Task list toggle logic
test/
  tools/                — Unit tests for each tool module
```

### File Write Strategy

All tools follow a consistent read-manipulate-write lifecycle:

1. **Read**: Load the target file's full contents into memory
2. **Parse & Manipulate**: Perform all edits on in-memory content (no partial writes)
3. **Atomic Write**: Write to a temporary file, then rename to replace the original — preventing data loss on failure

### Line Numbers

All line number parameters are **1-indexed** to match user expectations and VS Code's UI display.

## Error Handling

- Non-existent target files produce clear error messages
- Invalid line numbers (zero, negative, exceeding document length) return descriptive errors without modifying the file
- Malformed markdown tables are skipped silently by `md-table-format`
- Non-.md files produce an unsupported-file-type error
- Invalid configuration values fall back to defaults gracefully

## License

See [LICENSE.txt](LICENSE.txt) and [UNLICENSE](UNLICENSE).
