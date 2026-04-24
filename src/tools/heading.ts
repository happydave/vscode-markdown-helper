import * as vscode from 'vscode';
import { validateMarkdownFile } from './registry.js';

/**
 * Result of a heading operation.
 */
export interface HeadingResult {
	success: boolean;
	message: string;
	linesChanged?: number;
	newContent?: string; // Modified content to write back
}

/**
 * Renumber all headings in the content to restore sequential order per parent heading.
 * H1s → 1,2,3...; H2s under each H1 → 1,2,3...; etc.
 * Preserves original heading text content; only modifies numeric prefix.
 */
export function renumberHeadings(content: string): HeadingResult {
	const lines = content.split('\n');
	let linesChanged = 0;

	// Track counter per heading level (1-indexed)
	const counters: Record<number, number> = {};

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const match = line.match(/^(#{1,6})\s+(.+)$/);

		if (!match) continue;

		const level = match[1].length;
		const text = match[2];

		// Initialize counter for this level if needed
		if (counters[level] === undefined) {
			counters[level] = 0;
		}

		// Reset counters of deeper levels when we encounter a shallower heading
		for (let l = level + 1; l <= 6; l++) {
			delete counters[l];
		}

		// Increment counter for this level
		counters[level]++;

		const newNumberedText = `${counters[level]} ${text}`;
		const newLine = `${match[1]} ${newNumberedText}`;

		if (line !== newLine) {
			lines[i] = newLine;
			linesChanged++;
		}
	}

	return {
		success: true,
		message: `Renumbered headings in document. ${linesChanged} lines changed.`,
		linesChanged,
		newContent: lines.join('\n'),
	};
}

/**
 * Promote a heading at the specified 1-indexed line number.
 * Removes one leading # from the heading.
 */
export function promoteHeading(content: string, lineNumber: number): HeadingResult {
	const lines = content.split('\n');
	const index = lineNumber - 1; // Convert to 0-indexed

	if (index < 0 || index >= lines.length) {
		return {
			success: false,
			message: `Invalid line number ${lineNumber}. Document has ${lines.length} lines.`,
		};
	}

	const line = lines[index];
	const match = line.match(/^(#{1,6})\s+(.+)$/);

	if (!match) {
		return {
			success: false,
			message: `Line ${lineNumber} is not a heading.`,
		};
	}

	const level = match[1].length;

	if (level === 1) {
		return {
			success: false,
			message: `Line ${lineNumber} is already an H1 heading and cannot be promoted further.`,
		};
	}

	const newLevel = level - 1;
	const newLine = `${'#'.repeat(newLevel)} ${match[2]}`;
	lines[index] = newLine;

	return {
		success: true,
		message: `Promoted heading on line ${lineNumber} from H${level} to H${newLevel}.`,
		linesChanged: 1,
		newContent: lines.join('\n'),
	};
}

/**
 * Demote a heading at the specified 1-indexed line number.
 * Adds one leading # to the heading.
 */
export function demoteHeading(content: string, lineNumber: number): HeadingResult {
	const lines = content.split('\n');
	const index = lineNumber - 1; // Convert to 0-indexed

	if (index < 0 || index >= lines.length) {
		return {
			success: false,
			message: `Invalid line number ${lineNumber}. Document has ${lines.length} lines.`,
		};
	}

	const line = lines[index];
	const match = line.match(/^(#{1,6})\s+(.+)$/);

	if (!match) {
		return {
			success: false,
			message: `Line ${lineNumber} is not a heading.`,
		};
	}

	const level = match[1].length;

	if (level >= 6) {
		return {
			success: false,
			message: `Line ${lineNumber} is already an H6 heading and cannot be demoted further.`,
		};
	}

	const newLevel = level + 1;
	const newLine = `${'#'.repeat(newLevel)} ${match[2]}`;
	lines[index] = newLine;

	return {
		success: true,
		message: `Demoted heading on line ${lineNumber} from H${level} to H${newLevel}.`,
		linesChanged: 1,
		newContent: lines.join('\n'),
	};
}

/**
 * Validate a line number parameter.
 */
export function validateLineNumber(lineNumber: number | undefined, totalLines: number): HeadingResult {
	if (lineNumber === undefined) {
		return { success: false, message: 'Line number is required.' };
	}

	if (lineNumber <= 0 || lineNumber > totalLines) {
		return {
			success: false,
			message: `Invalid line number ${lineNumber}. Document has ${totalLines} lines.`,
		};
	}

	return { success: true, message: 'Line number is valid.' };
}
