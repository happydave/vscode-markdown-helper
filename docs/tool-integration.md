# VS Code Language Model Tool Integration

To make a tool available in the GitHub Copilot "Configure Tools..." menu, you must contribute it through the VS Code API.

## 1. Register the Tool in `package.json`
Add a `languageModelTools` entry under `contributes`. This defines how the tool appears in the UI and how the LLM understands its purpose.

```json
"contributes": {
  "languageModelTools": [
    {
      "name": "myExtension_doTask",
      "displayName": "My Custom Tool",
      "userDescription": "Briefly describes what this tool does in the picker.",
      "canBeReferencedInPrompt": true,
      "toolReferenceName": "doTask",
      "icon": "$(tools)",
      "modelDescription": "Instructions for the LLM on when to call this tool.",
      "inputSchema": {
        "type": "object",
        "properties": {
          "query": { "type": "string", "description": "The search term" }
        },
        "required": ["query"]
      }
    }
  ]
}
```

## 2. Implement the Tool in `extension.ts`
Register the actual logic in your extension's `activate` function using `vscode.lm.registerTool`.

```typescript
import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext) {
    context.subscriptions.push(
        vscode.lm.registerTool('myExtension_doTask', {
            async invoke(options, token) {
                const { query } = options.input;
                
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`Task completed for: ${query}`)
                ]);
            }
        })
    );
}
```

## Context: MCP Servers vs. Extension Tools
It is a common misconception that the "Configure Tools" menu is exclusive to the Model Context Protocol (MCP). VS Code actually supports **three distinct types of tools** in that menu:

*   **Built-in Tools**: Provided natively by VS Code (e.g., `#codebase`).
*   **MCP Tools**: Provided by external MCP servers configured via your user settings.
*   **Extension Tools**: Tools contributed by standard VS Code extensions using the **Language Model Tool API** (as shown above).

**Why use an Extension Tool over MCP?**  
If you are building a VS Code extension, using the native API is generally preferred. It runs directly in the extension host, giving your tool seamless access to the full `vscode` namespace (workspace, editor, terminal, etc.) without the overhead of an external transport layer.
