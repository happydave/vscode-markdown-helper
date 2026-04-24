import * as vscode from 'vscode';
import { validateMarkdownFile } from './registry.js';

/**
 * Result of a task list operation.
 */
export interface TaskListResult {
	success: boolean;
	message: string;
	itemsToggled?: number;
	newContent?: string; // Modified content to write back
}

/**
 * Toggle task list items in the content.
 * If lineNumber is provided, toggle only that specific line.
 * Otherwise, toggle all task list items in the document.
 */
export function toggleTaskList(
	content: string,
	lineNumber?: number,
	outputChannel?: vscode.LogOutputChannel
): TaskListResult {
	const lines = content.split('\n');
	let toggledCount = 0;

	if (lineNumber !== undefined) {
		// Toggle only the specified line
		const index = lineNumber - 1; // Convert to 0-indexed

		if (index < 0 || index >= lines.length) {
			return {
				success: false,
				message: `Invalid line number ${lineNumber}. Document has ${lines.length} lines.`,
			};
		}

		const result = toggleSingleTaskLine(lines[index]);
		if (result.toggled) {
			lines[index] = result.line;
			toggledCount++;
		} else if (outputChannel) {
			outputChannel.debug(`Line ${lineNumber} is not a task list item, skipping.`);
		}
	} else {
		// Toggle all task list items in the document
		let inCodeBlock = false;

		for (let i = 0; i < lines.length; i++) {
			const line = lines[i];

			// Track code block boundaries to skip task-like lines inside them
			if (/^(```|~~~)/.test(line.trim())) {
				inCodeBlock = !inCodeBlock;
				continue;
			}

			if (inCodeBlock) continue;

			const result = toggleSingleTaskLine(line);
			if (result.toggled) {
				lines[i] = result.line;
				toggledCount++;
			}
		}
	}

	return {
		success: true,
		message: `Toggled ${toggledCount} task list item(s).`,
		itemsToggled: toggledCount,
		newContent: lines.join('\n'),
	};
}

/**
 * Toggle a single task list line between unchecked and checked.
 */
function toggleSingleTaskLine(line: string): { toggled: boolean; line: string } {
	// Match task list items: optional whitespace, -, space, [ ] or [x] or [X], space
	const match = line.match(/^(\s*-\s+)\[([ xX])\](.*)$/);

	if (!match) {
		return { toggled: false, line };
	}

	const prefix = match[1]; // Leading whitespace and dash
	const state = match[2]; // Current checkbox state
	const rest = match[3]; // Rest of the line after the checkbox

	let newState: string;
	if (state === ' ') {
		newState = 'x';
	} else {
		newState = ' ';
	}

	return {
		toggled: true,
		line: `${prefix}[${newState}]${rest}`,
	};
}
