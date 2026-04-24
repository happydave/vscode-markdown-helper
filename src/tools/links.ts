import * as vscode from 'vscode';
import { validateMarkdownFile } from './registry.js';

/**
 * Result of a link validation operation.
 */
export interface LinkValidationResult {
	success: boolean;
	message: string;
	issues: LinkIssue[];
}

/**
 * Represents a single link issue found during validation.
 */
export interface LinkIssue {
	lineNumber: number;
	linkText: string;
	linkTarget: string;
	issueType: 'broken-file' | 'missing-anchor';
	description: string;
}

/**
 * Validate all internal links in the content and report issues via output channel.
 * Does not modify the source file.
 */
export function validateLinks(
	content: string,
	outputChannel: vscode.LogOutputChannel,
	workspaceRoots: vscode.Uri[]
): LinkValidationResult {
	const lines = content.split('\n');
	const issues: LinkIssue[] = [];

	// Extract all headings for anchor validation (using GFM slug conventions)
	const headingSlugs = extractHeadingSlugs(content);

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const lineNumber = i + 1; // 1-indexed

		// Find inline links: [text](path) or [text](path#anchor)
		const inlineLinkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
		let match: RegExpExecArray | null;
		while ((match = inlineLinkRegex.exec(line)) !== null) {
			const linkText = match[1];
			const linkTarget = match[2];

			if (linkTarget.startsWith('http://') || linkTarget.startsWith('https://')) {
				continue; // Skip external URLs
			}

			validateLinkTarget(linkText, linkTarget, lineNumber, issues, headingSlugs);
		}

		// Find reference-style links: [text][ref] or [text][]
		const refLinkRegex = /\[([^\]]+)\]\[([^\]]*)\]/g;
		while ((match = refLinkRegex.exec(line)) !== null) {
			if (match[1] === match[2]) continue; // Skip if same as inline link style
			const linkText = match[1];
			const linkTarget = match[2] || match[1];

			validateLinkTarget(linkText, linkTarget, lineNumber, issues, headingSlugs);
		}
	}

	// Report findings via output channel
	outputChannel.clear();
	if (issues.length === 0) {
		outputChannel.info('No broken links found.');
	} else {
		outputChannel.warn(`Found ${issues.length} link issue(s):`);
		for (const issue of issues) {
			outputChannel.warn(
				`Line ${issue.lineNumber}: [${issue.linkText}](${issue.linkTarget}) — ${issue.description}`
			);
		}
	}

	return {
		success: true,
		message: `Validated links in document. Found ${issues.length} issue(s).`,
		issues,
	};
}

/**
 * Validate all internal links in a file by filename.
 * Does not modify the source file. Returns issues found.
 */
export async function validateLinksFromFile(
	filename: string,
	outputChannel: vscode.LogOutputChannel
): Promise<LinkValidationResult> {
	const content = await readFileContent(filename);
	const workspaceRoots = vscode.workspace.workspaceFolders?.map((f) => f.uri) || [];
	return validateLinks(content, outputChannel, workspaceRoots);
}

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
 * Validate a single link target against workspace roots and heading slugs.
 */
function validateLinkTarget(
	linkText: string,
	linkTarget: string,
	lineNumber: number,
	issues: LinkIssue[],
	headingSlugs: Set<string>
): void {
	const [filePath, anchor] = splitLinkPath(linkTarget);

	// Validate file path if present
	if (filePath) {
		const resolved = resolveFilePath(filePath);
		if (!resolved) {
			issues.push({
				lineNumber,
				linkText,
				linkTarget,
				issueType: 'broken-file',
				description: `File not found: ${filePath}`,
			});
			return; // Don't check anchor if file is broken
		}
	}

	// Validate anchor if present
	if (anchor) {
		const slug = generateSlug(anchor);
		if (!headingSlugs.has(slug)) {
			issues.push({
				lineNumber,
				linkText,
				linkTarget,
				issueType: 'missing-anchor',
				description: `Anchor not found: #${anchor}`,
			});
		}
	}
}

/**
 * Split a link target into file path and anchor parts.
 */
function splitLinkPath(linkTarget: string): [string, string] {
	const hashIndex = linkTarget.indexOf('#');
	if (hashIndex === -1) {
		return [linkTarget, ''];
	}
	return [linkTarget.slice(0, hashIndex), linkTarget.slice(hashIndex + 1)];
}

/**
 * Resolve a file path against workspace roots.
 */
function resolveFilePath(filePath: string): vscode.Uri | null {
	for (const folder of vscode.workspace.workspaceFolders || []) {
		const candidate = vscode.Uri.joinPath(folder.uri, filePath);
		try {
			vscode.workspace.fs.stat(candidate);
			return candidate;
		} catch {
			continue;
		}
	}
	return null;
}

/**
 * Extract all heading slugs from the content using GFM slug conventions.
 */
function extractHeadingSlugs(content: string): Set<string> {
	const slugs = new Set<string>();
	const lines = content.split('\n');

	for (const line of lines) {
		const match = line.match(/^(#{1,6})\s+(.+)$/);
		if (match) {
			const text = match[2].replace(/\{[^}]*\}$/, '').trim(); // Remove {#custom-anchor}
			const slug = generateSlug(text);
			slugs.add(slug);
		}
	}

	return slugs;
}

/**
 * Generate a GFM-compatible slug from heading text.
 * Lowercase, spaces to hyphens, remove non-alphanumeric except hyphens/underscores,
 * collapse consecutive hyphens.
 */
function generateSlug(text: string): string {
	return (
		text
			.toLowerCase()
			.replace(/[^\w\s-_.]/g, '') // Remove non-alphanumeric except hyphens and underscores
			.replace(/\s+/g, '-') // Convert spaces to hyphens
			.replace(/-+/g, '-') // Collapse consecutive hyphens
			.replace(/^-|-$/g, '') // Trim leading/trailing hyphens
	);
}
