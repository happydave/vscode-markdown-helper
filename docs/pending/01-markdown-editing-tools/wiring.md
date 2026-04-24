# MD Helper — Tool Wiring (Complete)

## Summary

Tools are now registered via the VS Code Language Model Tool API and will appear in the Copilot Chat "Configure Tools..." menu after a reload.

## What Makes Tools Appear in "Configure Tools..."

Fields required in each `languageModelTools` entry in `package.json`, verified against the official [microsoft/vscode-extension-samples chat-sample](https://github.com/microsoft/vscode-extension-samples/tree/main/chat-sample):

| Field | Required for UI | Notes |
|---|---|---|
| `name` | Yes | Unique tool identifier |
| `displayName` | Yes | Human-readable name shown in picker |
| `modelDescription` | Yes | Instructions for the LLM |
| `canBeReferencedInPrompt` | Yes — must be `true` | Enables tool in Configure Tools menu |
| `toolReferenceName` | Yes (when canBeReferencedInPrompt=true) | Short camelCase reference name |
| `inputSchema` | Yes | JSON Schema defining parameters |
| `icon` | No | `$(codicon-name)` ThemeIcon syntax is valid |
| `tags` | No | Useful for filtering via `vscode.lm.tools` |

**`userDescription` is NOT a valid field** — it does not appear in the official sample and caused manifest rejection that broke the LM tool subsystem for all extensions. Omit it.

## Current package.json State

All 7 tools have the required fields. Example:

```json
{
  "name": "md-heading-renumber",
  "tags": ["markdown"],
  "displayName": "MD Helper: Renumber Headings",
  "modelDescription": "Renumber all headings in a markdown file...",
  "canBeReferencedInPrompt": true,
  "toolReferenceName": "mdHeadingRenumber",
  "icon": "$(list-ordered)",
  "inputSchema": {
    "type": "object",
    "properties": {
      "filename": { "type": "string", "description": "..." }
    },
    "required": ["filename"]
  }
}
```

## extension.ts Registration

```typescript
for (const { name, tool } of lmTools) {
    const disposable = vscode.lm.registerTool(name, tool);
    context.subscriptions.push(disposable);
}
```

## Verification Steps

1. Run `make compile`
2. Reinstall the `.vsix` or reload the Extension Development Host
3. Open Copilot Chat (`Ctrl+Alt+I`)
4. Click "Configure Tools..." — MD Helper tools should appear
