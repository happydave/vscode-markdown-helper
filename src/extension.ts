import * as vscode from 'vscode';
import { loadSettings } from './config.js';
import { lmTools } from './tools/lmTools.js';
import { renumberHeadings, promoteHeading, demoteHeading } from './tools/heading.js';
import { formatTables, insertTable } from './tools/table.js';
import { validateLinks } from './tools/links.js';
import { toggleTaskList } from './tools/tasklist.js';

let outputChannel: vscode.LogOutputChannel;

export function activate(context: vscode.ExtensionContext) {
	// Initialize output channel (first statement in activate)
	outputChannel = vscode.window.createOutputChannel('md-helper', { log: true });
	context.subscriptions.push(outputChannel);
	outputChannel.info('MD Helper extension activated.');

	// Load settings
	const settings = loadSettings(context);
	cachedSettings = settings;
	outputChannel.debug(`Settings loaded: openFilesAfterEdit=${settings.openFilesAfterEdit}`);

	// Register all tools with the Language Model API (vscode.lm)
	// This makes them available to Copilot Chat as invocable functions.
	for (const { name, tool } of lmTools) {
		const disposable = (vscode.lm as any).registerTool(name, tool);
		context.subscriptions.push(disposable);
		outputChannel.info(`Registered LM tool: ${name}`);
	}

	outputChannel.info('All tools registered successfully.');

	return {};
}

export function deactivate() {
	outputChannel.info('MD Helper extension deactivated.');
	outputChannel.dispose();
}

/**
 * Execute md-tasklist-toggle tool via command handler.
 */
async function executeTaskListToggle(
	filename: string,
	lineNumber?: number
): Promise<vscode.MessageItem> {
	const args = lineNumber !== undefined ? ` on line ${lineNumber}` : '';
	outputChannel.info(`Executing md-tasklist-toggle on ${filename}${args}`);

	try {
		const content = await readFileContent(filename);
		const result = toggleTaskList(content, lineNumber);

		if (!result.success) {
			throw new Error(result.message);
		}

		await writeFileAtomic(filename, result.newContent ?? content);
		outputChannel.info(result.message);
		return { title: 'OK', isCloseAffordance: true };
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		await vscode.window.showErrorMessage(`MD Helper: ${message}`);
		outputChannel.error(`Error executing command: ${message}`);
		return { title: 'Error' };
	}
}

/**
 * Execute md-heading-promote tool via command handler.
 */
async function executeHeadingPromote(
	filename: string,
	lineNumber: number
): Promise<vscode.MessageItem> {
	outputChannel.info(`Executing md-heading-promote on ${filename} at line ${lineNumber}`);

	try {
		const content = await readFileContent(filename);
		const result = promoteHeading(content, lineNumber);

		if (!result.success) {
			throw new Error(result.message);
		}

		await writeFileAtomic(filename, result.newContent ?? content);
		outputChannel.info(result.message);
		return { title: 'OK', isCloseAffordance: true };
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		await vscode.window.showErrorMessage(`MD Helper: ${message}`);
		outputChannel.error(`Error executing command: ${message}`);
		return { title: 'Error' };
	}
}

/**
 * Execute md-heading-demote tool via command handler.
 */
async function executeHeadingDemote(
	filename: string,
	lineNumber: number
): Promise<vscode.MessageItem> {
	outputChannel.info(`Executing md-heading-demote on ${filename} at line ${lineNumber}`);

	try {
		const content = await readFileContent(filename);
		const result = demoteHeading(content, lineNumber);

		if (!result.success) {
			throw new Error(result.message);
		}

		await writeFileAtomic(filename, result.newContent ?? content);
		outputChannel.info(result.message);
		return { title: 'OK', isCloseAffordance: true };
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		await vscode.window.showErrorMessage(`MD Helper: ${message}`);
		outputChannel.error(`Error executing command: ${message}`);
		return { title: 'Error' };
	}
}

/**
 * Execute md-insert-table tool via command handler.
 */
async function executeInsertTable(
	filename: string,
	rows: number,
	columns: number,
	position?: number,
	hasHeader?: boolean
): Promise<vscode.MessageItem> {
	outputChannel.info(`Executing md-insert-table on ${filename}: ${rows}x${columns} at line ${position ?? 'end'}`);

	try {
		const content = await readFileContent(filename);
		const result = insertTable(content, rows, columns, position, hasHeader ?? true);

		if (!result.success) {
			throw new Error(result.message);
		}

		await writeFileAtomic(filename, result.newContent ?? content);
		outputChannel.info(result.message);
		return { title: 'OK', isCloseAffordance: true };
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		await vscode.window.showErrorMessage(`MD Helper: ${message}`);
		outputChannel.error(`Error executing command: ${message}`);
		return { title: 'Error' };
	}
}

/**
 * Read a file from the workspace and return its content.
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

	// Create temp file in the same directory
	const tempUri = vscode.Uri.joinPath(
		workspaceFolder.uri,
		`.md-helper-tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`,
	);
	const encoder = new TextEncoder();
	await vscode.workspace.fs.writeFile(tempUri, encoder.encode(content));

	// Atomically replace the target file
	try {
		await vscode.workspace.fs.rename(tempUri, targetUri, { overwrite: true });
	} catch (error) {
		// Clean up temp file on failure
		try {
			await vscode.workspace.fs.delete(tempUri);
		} catch {
			// Ignore cleanup errors
		}
		throw new Error(`Failed to write file ${filename}: ${error instanceof Error ? error.message : String(error)}`);
	}
}

/**
 * Resolve a filename (relative to workspace root) to a VS Code URI.
 */
function resolveFileUri(filename: string): vscode.Uri | null {
	const folders = vscode.workspace.workspaceFolders;
	if (!folders) return null;

	for (const folder of folders) {
		const uri = vscode.Uri.joinPath(folder.uri, filename);
		try {
			vscode.workspace.fs.stat(uri);
			return uri;
		} catch {
			continue;
		}
	}

	// If file doesn't exist in any workspace folder, try to create it
	// Use the first workspace folder as default
	const folder = folders[0];
	return vscode.Uri.joinPath(folder.uri, filename);
}

/**
 * Open a file in an editor tab if settings allow.
 */
async function openFile(filename: string): Promise<void> {
	const uri = resolveFileUri(filename);
	if (uri) {
		try {
			const doc = await vscode.workspace.openTextDocument(uri);
			await vscode.window.showTextDocument(doc);
		} catch {
			// Ignore errors opening file
		}
	}
}

/**
 * Get current settings.
 */
let cachedSettings: ReturnType<typeof loadSettings>;

function getSettings() {
	return cachedSettings;
}

// --- Legacy command handlers for backward compatibility ---

vscode.commands.registerCommand('md-helper.headingRenumber', async (args: Record<string, unknown>) => {
	const filename = args?.filename as string | undefined;
	if (!filename) {
		await vscode.window.showErrorMessage('MD Helper: Filename is required.');
		return { title: 'Error' };
	}
	return executeHeadingRenumber(filename);
});

vscode.commands.registerCommand('md-helper.tableFormat', async (args: Record<string, unknown>) => {
	const filename = args?.filename as string | undefined;
	if (!filename) {
		await vscode.window.showErrorMessage('MD Helper: Filename is required.');
		return { title: 'Error' };
	}
	return executeTableFormat(filename);
});

vscode.commands.registerCommand('md-helper.linkValidate', async (args: Record<string, unknown>) => {
	const filename = args?.filename as string | undefined;
	if (!filename) {
		await vscode.window.showErrorMessage('MD Helper: Filename is required.');
		return { title: 'Error' };
	}
	return executeLinkValidation(filename);
});

vscode.commands.registerCommand('md-helper.tasklistToggle', async (args: Record<string, unknown>) => {
	const filename = args?.filename as string | undefined;
	if (!filename) {
		await vscode.window.showErrorMessage('MD Helper: Filename is required.');
		return { title: 'Error' };
	}
	const lineNumber = args?.lineNumber as number | undefined;
	return executeTaskListToggle(filename, lineNumber);
});

vscode.commands.registerCommand('md-helper.headingPromote', async (args: Record<string, unknown>) => {
	const filename = args?.filename as string | undefined;
	if (!filename) {
		await vscode.window.showErrorMessage('MD Helper: Filename is required.');
		return { title: 'Error' };
	}
	const lineNumber = args?.lineNumber as number | undefined;
	if (lineNumber === undefined) {
		await vscode.window.showErrorMessage('MD Helper: Line number is required for heading promotion.');
		return { title: 'Error' };
	}
	return executeHeadingPromote(filename, lineNumber);
});

vscode.commands.registerCommand('md-helper.headingDemote', async (args: Record<string, unknown>) => {
	const filename = args?.filename as string | undefined;
	if (!filename) {
		await vscode.window.showErrorMessage('MD Helper: Filename is required.');
		return { title: 'Error' };
	}
	const lineNumber = args?.lineNumber as number | undefined;
	if (lineNumber === undefined) {
		await vscode.window.showErrorMessage('MD Helper: Line number is required for heading demotion.');
		return { title: 'Error' };
	}
	return executeHeadingDemote(filename, lineNumber);
});

vscode.commands.registerCommand('md-helper.insertTable', async (args: Record<string, unknown>) => {
	const filename = args?.filename as string | undefined;
	if (!filename) {
		await vscode.window.showErrorMessage('MD Helper: Filename is required.');
		return { title: 'Error' };
	}
	const rows = args?.rows as number | undefined;
	const columns = args?.columns as number | undefined;
	const position = args?.position as number | undefined;
	const hasHeader = args?.hasHeader as boolean | undefined;
	if (rows === undefined || columns === undefined) {
		await vscode.window.showErrorMessage('MD Helper: Rows and columns are required for table insertion.');
		return { title: 'Error' };
	}
	return executeInsertTable(filename, rows, columns, position, hasHeader);
});

// --- Tool implementations (for command handlers) ---

async function executeHeadingRenumber(filename: string): Promise<vscode.MessageItem> {
	outputChannel.info(`Executing md-heading-renumber on ${filename}`);

	try {
		const content = await readFileContent(filename);
		const result = renumberHeadings(content);

		if (!result.success) {
			throw new Error(result.message);
		}

		await writeFileAtomic(filename, result.newContent ?? content);
		outputChannel.info(result.message);
		return { title: 'OK', isCloseAffordance: true };
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		await vscode.window.showErrorMessage(`MD Helper: ${message}`);
		outputChannel.error(`Error executing command: ${message}`);
		return { title: 'Error' };
	}
}

async function executeTableFormat(filename: string): Promise<vscode.MessageItem> {
	outputChannel.info(`Executing md-table-format on ${filename}`);

	try {
		const content = await readFileContent(filename);
		const result = formatTables(content);

		if (!result.success) {
			throw new Error(result.message);
		}

		await writeFileAtomic(filename, result.newContent ?? content);
		outputChannel.info(result.message);
		return { title: 'OK', isCloseAffordance: true };
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		await vscode.window.showErrorMessage(`MD Helper: ${message}`);
		outputChannel.error(`Error executing command: ${message}`);
		return { title: 'Error' };
	}
}

async function executeLinkValidation(filename: string): Promise<vscode.MessageItem> {
	outputChannel.info(`Executing md-link-validate on ${filename}`);

	try {
		const content = await readFileContent(filename);
		const workspaceRoots = vscode.workspace.workspaceFolders?.map((f) => f.uri) || [];
		const result = validateLinks(content, outputChannel, workspaceRoots);

		if (result.issues.length > 0) {
			await vscode.window.showInformationMessage(
				`MD Helper: Found ${result.issues.length} link issue(s). See output channel for details.`
			);
		} else {
			outputChannel.info('No broken links found.');
		}

		return { title: 'OK', isCloseAffordance: true };
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		await vscode.window.showErrorMessage(`MD Helper: ${message}`);
		outputChannel.error(`Error executing command: ${message}`);
		return { title: 'Error' };
	}
}

