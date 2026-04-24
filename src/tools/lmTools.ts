import * as vscode from 'vscode';
import { renumberHeadings, promoteHeading, demoteHeading } from './heading.js';
import { formatTables, insertTable } from './table.js';
import { validateLinksFromFile } from './links.js';
import { toggleTaskList } from './tasklist.js';

/**
 * Read file content from the workspace.
 */
async function readFileContent(filename: string): Promise<string> {
	const uri = resolveFileUri(filename);
	if (!uri) {
		throw new Error(`File not found: ${filename}`);
	}
	const data = await vscode.workspace.fs.readFile(uri);
	return new TextDecoder().decode(data);
}

/**
 * Write content to a file atomically (write to temp, then rename).
 */
async function writeFileAtomic(filename: string, content: string): Promise<void> {
	const targetUri = resolveFileUri(filename);
	if (!targetUri) {
		throw new Error(`File not found: ${filename}`);
	}

	const workspaceFolder = vscode.workspace.getWorkspaceFolder(targetUri);
	if (!workspaceFolder) {
		throw new Error(`Cannot determine workspace folder for: ${filename}`);
	}

	const tempUri = vscode.Uri.joinPath(
		workspaceFolder.uri,
		`.md-helper-tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`,
	);
	const encoder = new TextEncoder();
	await vscode.workspace.fs.writeFile(tempUri, encoder.encode(content));

	try {
		await vscode.workspace.fs.rename(tempUri, targetUri, { overwrite: true });
	} catch (error) {
		try {
			await vscode.workspace.fs.delete(tempUri);
		} catch { /* ignore cleanup errors */ }
		throw new Error(`Failed to write file: ${filename}`);
	}
}

/**
 * Resolve a filename relative to workspace root to a VS Code URI.
 */
function resolveFileUri(filename: string): vscode.Uri | undefined {
	const uri = vscode.Uri.file(filename);
	const folder = vscode.workspace.getWorkspaceFolder(uri);
	if (folder) {
		return vscode.Uri.joinPath(folder.uri, filename).with({ path: vscode.Uri.parse(filename).path });
	}
	// Fallback: try as absolute path
	if (filename.startsWith('/')) {
		return vscode.Uri.file(filename);
	}
	// Try all workspace folders
	const folders = vscode.workspace.workspaceFolders || [];
	for (const folder of folders) {
		const candidate = vscode.Uri.joinPath(folder.uri, filename);
		try {
			vscode.workspace.fs.stat(candidate);
			return candidate;
		} catch { /* not found, try next */ }
	}
	return undefined;
}

/**
 * Validate that a file is a markdown file (.md).
 */
function validateMarkdownFile(filename: string): void {
	if (!filename.toLowerCase().endsWith('.md')) {
		throw new Error(`Unsupported file type "${filename}". Only .md files are supported.`);
	}
}

// --- Tool Input Types ---

interface HeadingRenumberInput { filename: string; }
interface TableFormatInput { filename: string; }
interface LinkValidateInput { filename: string; }
interface TaskListToggleInput { filename: string; lineNumber?: number; }
interface HeadingPromoteInput { filename: string; lineNumber: number; }
interface HeadingDemoteInput { filename: string; lineNumber: number; }
interface InsertTableInput {
	filename: string;
	rows: number;
	columns: number;
	position?: number;
	hasHeader?: boolean;
}

// --- Tool Implementations ---

/** md-heading-renumber tool */
const headingRenumberTool: vscode.LanguageModelTool<HeadingRenumberInput> = {
	invoke(options, _token) {
		const { filename } = options.input;
		validateMarkdownFile(filename);
		return (async () => {
			try {
				const content = await readFileContent(filename);
				const result = renumberHeadings(content);

				if (!result.success || !result.newContent) {
					return new vscode.LanguageModelToolResult([
						new vscode.LanguageModelTextPart(result.message),
					]);
				}

				await writeFileAtomic(filename, result.newContent);
				return new vscode.LanguageModelToolResult([
					new vscode.LanguageModelTextPart(
						`Successfully renumbered headings in ${filename}. ` +
						`${result.linesChanged || 0} heading(s) updated.`
					),
				]);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				return new vscode.LanguageModelToolResult([
					new vscode.LanguageModelTextPart(`Error: ${message}`),
				]);
			}
		})();
	},
};

/** md-table-format tool */
const tableFormatTool: vscode.LanguageModelTool<TableFormatInput> = {
	invoke(options, _token) {
		const { filename } = options.input;
		validateMarkdownFile(filename);
		return (async () => {
			try {
				const content = await readFileContent(filename);
				const result = formatTables(content);

				if (!result.success || !result.newContent) {
					return new vscode.LanguageModelToolResult([
						new vscode.LanguageModelTextPart(result.message),
					]);
				}

				await writeFileAtomic(filename, result.newContent);
				return new vscode.LanguageModelToolResult([
					new vscode.LanguageModelTextPart(
						`Successfully formatted tables in ${filename}. ` +
						`${result.tablesFound || 0} table(s) aligned.`
					),
				]);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				return new vscode.LanguageModelToolResult([
					new vscode.LanguageModelTextPart(`Error: ${message}`),
				]);
			}
		})();
	},
};

/** md-link-validate tool */
const linkValidateTool: vscode.LanguageModelTool<LinkValidateInput> = {
	invoke(options, _token) {
		const { filename } = options.input;
		validateMarkdownFile(filename);
		return (async () => {
			try {
				const outputChannel = vscode.window.createOutputChannel('md-helper', { log: true });
				const result = await validateLinksFromFile(filename, outputChannel);

				if (result.issues.length === 0) {
					outputChannel.dispose();
					return new vscode.LanguageModelToolResult([
						new vscode.LanguageModelTextPart(
							`No link issues found in ${filename}. All internal links are valid.`
						),
					]);
				}

				const report = result.issues.map((issue, i) =>
					`${i + 1}. [${issue.issueType}] Line ${issue.lineNumber}: "${issue.linkText}" — ${issue.description}`
				).join('\n');

				outputChannel.dispose();
				return new vscode.LanguageModelToolResult([
					new vscode.LanguageModelTextPart(
						`Found ${result.issues.length} link issue(s) in ${filename}:\n\n${report}`
					),
				]);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(`Error: ${message}`)]);
			}
		})();
	},
};

/** md-tasklist-toggle tool */
const taskListToggleTool: vscode.LanguageModelTool<TaskListToggleInput> = {
	invoke(options, _token) {
		const { filename, lineNumber } = options.input;
		validateMarkdownFile(filename);
		return (async () => {
			try {
				const content = await readFileContent(filename);
				const result = toggleTaskList(content, lineNumber);

				if (!result.success || !result.newContent) {
					return new vscode.LanguageModelToolResult([
						new vscode.LanguageModelTextPart(result.message),
					]);
				}

				await writeFileAtomic(filename, result.newContent);
				return new vscode.LanguageModelToolResult([
					new vscode.LanguageModelTextPart(
						`Successfully toggled task list items in ${filename}. ` +
						`${result.itemsToggled || 0} item(s) updated.`
					),
				]);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				return new vscode.LanguageModelToolResult([
					new vscode.LanguageModelTextPart(`Error: ${message}`),
				]);
			}
		})();
	},
};

/** md-heading-promote tool */
const headingPromoteTool: vscode.LanguageModelTool<HeadingPromoteInput> = {
	invoke(options, _token) {
		const { filename, lineNumber } = options.input;
		validateMarkdownFile(filename);
		return (async () => {
			try {
				const content = await readFileContent(filename);
				const result = promoteHeading(content, lineNumber);

				if (!result.success || !result.newContent) {
					return new vscode.LanguageModelToolResult([
						new vscode.LanguageModelTextPart(result.message),
					]);
				}

				await writeFileAtomic(filename, result.newContent);
				return new vscode.LanguageModelToolResult([
					new vscode.LanguageModelTextPart(
						`Successfully promoted heading at line ${lineNumber} in ${filename}.`
					),
				]);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				return new vscode.LanguageModelToolResult([
					new vscode.LanguageModelTextPart(`Error: ${message}`),
				]);
			}
		})();
	},
};

/** md-heading-demote tool */
const headingDemoteTool: vscode.LanguageModelTool<HeadingDemoteInput> = {
	invoke(options, _token) {
		const { filename, lineNumber } = options.input;
		validateMarkdownFile(filename);
		return (async () => {
			try {
				const content = await readFileContent(filename);
				const result = demoteHeading(content, lineNumber);

				if (!result.success || !result.newContent) {
					return new vscode.LanguageModelToolResult([
						new vscode.LanguageModelTextPart(result.message),
					]);
				}

				await writeFileAtomic(filename, result.newContent);
				return new vscode.LanguageModelToolResult([
					new vscode.LanguageModelTextPart(
						`Successfully demoted heading at line ${lineNumber} in ${filename}.`
					),
				]);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				return new vscode.LanguageModelToolResult([
					new vscode.LanguageModelTextPart(`Error: ${message}`),
				]);
			}
		})();
	},
};

/** md-insert-table tool */
const insertTableTool: vscode.LanguageModelTool<InsertTableInput> = {
	invoke(options, _token) {
		const { filename, rows, columns, position, hasHeader } = options.input;
		validateMarkdownFile(filename);
		return (async () => {
			try {
				const content = await readFileContent(filename);
				const result = insertTable(content, rows, columns, position ?? undefined, hasHeader ?? true);

				if (!result.success || !result.newContent) {
					return new vscode.LanguageModelToolResult([
						new vscode.LanguageModelTextPart(result.message),
					]);
				}

				await writeFileAtomic(filename, result.newContent);
				const posInfo = position ? ` at line ${position}` : ' (appended)';
				return new vscode.LanguageModelToolResult([
					new vscode.LanguageModelTextPart(
						`Successfully inserted a ${rows}x${columns} table in ${filename}${posInfo}.`
					),
				]);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				return new vscode.LanguageModelToolResult([
					new vscode.LanguageModelTextPart(`Error: ${message}`),
				]);
			}
		})();
	},
};

// --- Export all tools for registration in extension.ts ---

export const lmTools = [
	{ name: 'md-heading-renumber', tool: headingRenumberTool },
	{ name: 'md-table-format', tool: tableFormatTool },
	{ name: 'md-link-validate', tool: linkValidateTool },
	{ name: 'md-tasklist-toggle', tool: taskListToggleTool },
	{ name: 'md-heading-promote', tool: headingPromoteTool },
	{ name: 'md-heading-demote', tool: headingDemoteTool },
	{ name: 'md-insert-table', tool: insertTableTool },
] as const;
