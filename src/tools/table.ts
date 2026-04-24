import * as vscode from 'vscode';
import { validateMarkdownFile } from './registry.js';

/**
 * Result of a table operation.
 */
export interface TableResult {
	success: boolean;
	message: string;
	tablesFound?: number;
	linesChanged?: number;
	newContent?: string; // Modified content to write back
}

/**
 * Format all markdown tables in the content by aligning column widths.
 * Preserves cell content; only modifies whitespace alignment.
 * Skips malformed tables silently.
 */
export function formatTables(content: string): TableResult {
	const lines = content.split('\n');
	let tablesFound = 0;
	let totalLinesChanged = 0;

	// Find table boundaries (blocks with | delimiters)
	const tables: Array<{ start: number; end: number }> = [];
	let i = 0;

	while (i < lines.length) {
		if (lines[i].includes('|')) {
			const start = i;
			// Look ahead to find the table end
			let j = i + 1;
			while (j < lines.length && lines[j].trim() !== '') {
				if (isTableSeparatorLine(lines[j])) {
					j++;
					continue;
				}
				if (!lines[j].includes('|')) break;
				j++;
			}

			const end = j - 1;
			if (end > start) {
				tables.push({ start, end });
				i = j;
			} else {
				i++;
			}
		} else {
			i++;
		}
	}

	// Format each table independently
	for (const table of tables) {
		const formatted = formatSingleTable(lines, table.start, table.end);
		if (formatted) {
			tablesFound++;
			totalLinesChanged += formatted.changed;
			for (let k = 0; k < formatted.lines.length; k++) {
				lines[table.start + k] = formatted.lines[k];
			}
		}
	}

	const newContent = lines.join('\n');
	return {
		success: true,
		message: `Formatted ${tablesFound} table(s) in document. ${totalLinesChanged} lines changed.`,
		tablesFound,
		linesChanged: totalLinesChanged,
		newContent,
	};
}

/**
 * Check if a line is a markdown table separator (---|---|---).
 */
function isTableSeparatorLine(line: string): boolean {
	const trimmed = line.trim();
	return /^[\s\-:|]+$/.test(trimmed) && trimmed.includes('-');
}

/**
 * Format a single table within the given line range.
 * Returns null if the table is malformed.
 */
function formatSingleTable(
	lines: string[],
	start: number,
	end: number
): { lines: string[]; changed: number } | null {
	// Parse all rows in this table block
	const rows: string[][] = [];

	for (let i = start; i <= end; i++) {
		const cells = parseTableRow(lines[i]);
		if (!cells) return null; // Malformed row
		rows.push(cells);
	}

	if (rows.length < 2) return null;

	// Calculate max width per column
	const colCount = Math.max(...rows.map((r) => r.length));
	const maxWidths: number[] = [];
	for (let c = 0; c < colCount; c++) {
		maxWidths.push(Math.max(...rows.map((r) => r[c]?.length ?? 0)));
	}

	// Pad each cell to its column's max width
	const changedRows: string[] = [];
	let changed = 0;

	for (let r = 0; r < rows.length; r++) {
		const isSeparator = isTableSeparatorLine(lines[start + r]);
		const paddedCells: string[] = [];

		for (let c = 0; c < colCount; c++) {
			const cell = rows[r][c] ?? '';
			if (isSeparator) {
				// Separator row: use dashes with optional colons
				paddedCells.push(formatSeparatorCell(cell, maxWidths[c]));
			} else {
				paddedCells.push(cell.padEnd(maxWidths[c]).padStart(maxWidths[c] + 2));
			}
		}

		const newLine = paddedCells.map((c) => ` ${c.trim()} `).join('|');
		if (lines[start + r] !== newLine) {
			changed++;
		}
		changedRows.push(newLine);
	}

	return { lines: changedRows, changed };
}

/**
 * Parse a table row into cells, handling escaped pipes.
 */
function parseTableRow(line: string): string[] | null {
	const trimmed = line.trim();
	if (!trimmed.startsWith('|') && !trimmed.endsWith('|')) return null;

	// Remove leading/trailing pipe
	let content = trimmed;
	if (content.startsWith('|')) content = content.slice(1);
	if (content.endsWith('|')) content = content.slice(0, -1);

	return content.split('|').map((c) => c.trim());
}

/**
 * Format a separator cell with appropriate dashes and optional colons.
 */
function formatSeparatorCell(cell: string, maxWidth: number): string {
	const trimmed = cell.trim();
	const hasLeftColon = trimmed.startsWith(':');
	const hasRightColon = trimmed.endsWith(':') && !hasLeftColon;

	let base = '-'.repeat(Math.max(maxWidth, 1));
	if (hasLeftColon) base = ':' + base;
	if (hasRightColon) base = base + ':';
	return base;
}

/**
 * Insert a new markdown table into the content at the specified position.
 */
export function insertTable(
	content: string,
	rows: number,
	columns: number,
	position?: number,
	hasHeader: boolean = true
): TableResult {
	if (rows < 1 || columns < 1) {
		return { success: false, message: 'Rows and columns must be >= 1.' };
	}

	const lines = content.split('\n');
	const tableLines = generateTableLines(rows, columns, hasHeader);

	let insertIndex: number;
	if (position === undefined) {
		insertIndex = lines.length; // Append at end
	} else if (position < 1 || position > lines.length) {
		return { success: false, message: `Invalid line number ${position}. Document has ${lines.length} lines.` };
	} else {
		insertIndex = position - 1; // Convert to 0-indexed
	}

	lines.splice(insertIndex, 0, ...tableLines);

	const newContent = lines.join('\n');
	return {
		success: true,
		message: `Inserted a ${rows}x${columns} table at line ${position ?? 'end'} of document.`,
		tablesFound: 1,
		linesChanged: tableLines.length,
		newContent,
	};
}

/**
 * Generate markdown table lines with the specified dimensions.
 */
function generateTableLines(rows: number, columns: number, hasHeader: boolean): string[] {
	const totalRows = hasHeader ? rows + 1 : rows; // header + separator + data rows
	const lines: string[] = [];

	if (hasHeader) {
		// Header row with placeholder names
		const headerCells = Array.from({ length: columns }, (_, i) => `Column ${i + 1}`);
		lines.push('| ' + headerCells.join(' | ') + ' |');

		// Separator row
		const separatorCells = Array(columns).fill('-');
		lines.push('| ' + separatorCells.join(' | ') + ' |');
	}

	// Data rows (empty cells)
	const dataRows = hasHeader ? rows : totalRows;
	for (let r = 0; r < dataRows; r++) {
		const emptyCells = Array(columns).fill('');
		lines.push('| ' + emptyCells.join(' | ') + ' |');
	}

	return lines;
}
