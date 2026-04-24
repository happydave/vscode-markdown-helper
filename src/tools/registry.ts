import * as vscode from 'vscode';

// Tool definition shape for AI function calling
export interface ToolDefinition {
	name: string;
	description: string;
	parameters: {
		type: 'object';
		properties: Record<string, { type: string; description: string }>;
		required: string[];
	};
}

// Registry of all available tools
const toolRegistry: ToolDefinition[] = [];

/**
 * Clear all registered tools from the registry.
 */
export function clearToolRegistry(): void {
	toolRegistry.length = 0;
}

/**
 * Register a tool definition in the registry.
 */
export function registerTool(tool: ToolDefinition): void {
	toolRegistry.push(tool);
}

/**
 * Get all registered tool definitions.
 */
export function getRegisteredTools(): ToolDefinition[] {
	return [...toolRegistry];
}

/**
 * Assemble all registered tool descriptions into a single system prompt block.
 * This block can be injected into an AI conversation's system message.
 */
export function buildSystemPrompt(): string {
	if (toolRegistry.length === 0) {
		return 'No tools available.';
	}

	const sections = toolRegistry.map((tool) => {
		const params = Object.entries(tool.parameters.properties)
			.map(([name, schema]) => `  - \`${name}\` (${schema.type}): ${schema.description}`)
			.join('\n');

		return `### ${tool.name}
${tool.description}

Parameters:
${params}`;
	});

	return `# MD Helper Tools

You have access to the following markdown editing tools. Each tool accepts a \`filename\` parameter (relative to workspace root) and operates on that file directly.

## Common Parameters

- \`filename\` (string, required): The path to the target markdown file, relative to the workspace root. All line numbers are 1-indexed.

${sections.join('\n\n')}`;
}

/**
 * Check if a filename is valid for operations (must be .md file).
 */
export function validateMarkdownFile(filename: string): boolean {
	return filename.toLowerCase().endsWith('.md');
}
