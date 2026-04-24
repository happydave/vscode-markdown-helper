import { formatTables, insertTable } from '../../src/tools/table';

describe('formatTables', () => {
	it('should align columns in a simple table', () => {
		const content = '| Name | Age |\n| --- | --- |\n| Alice | 30 |\n| Bob | 25 |';
		const result = formatTables(content);
		expect(result.success).toBe(true);
		expect(result.tablesFound).toBe(1);
	});

	it('should handle table with varying column widths', () => {
		const content = '| A | BB |\n| --- | --- |\n| C | DDEE |';
		const result = formatTables(content);
		expect(result.success).toBe(true);
		expect(result.tablesFound).toBe(1);
	});

	it('should handle multiple tables independently', () => {
		const content = '| X | Y |\n| --- | --- |\n| 1 | 2 |\n\nSome text\n\n| A | B |\n| --- | --- |\n| 3 | 4 |';
		const result = formatTables(content);
		expect(result.success).toBe(true);
		expect(result.tablesFound).toBe(2);
	});

	it('should handle empty document', () => {
		const content = '';
		const result = formatTables(content);
		expect(result.success).toBe(true);
		expect(result.tablesFound).toBe(0);
	});

	it('should skip lines without pipes', () => {
		const content = 'No table here\nJust text';
		const result = formatTables(content);
		expect(result.success).toBe(true);
		expect(result.tablesFound).toBe(0);
	});

	it('should return newContent for writing back', () => {
		const content = '| A | B |\n| --- | --- |\n| 1 | 2 |';
		const result = formatTables(content);
		expect(result.newContent).toBeDefined();
		expect(typeof result.newContent).toBe('string');
	});
});

describe('insertTable', () => {
	it('should insert a simple table at end of file', () => {
		const content = 'Some text\n';
		const result = insertTable(content, 2, 3);
		expect(result.success).toBe(true);
		expect(result.newContent).toContain('Column 1');
		expect(result.newContent).toContain('Column 2');
		expect(result.newContent).toContain('Column 3');
	});

	it('should insert table at specified position', () => {
		const content = 'Line 1\nLine 2\nLine 3';
		const result = insertTable(content, 1, 2, 2);
		expect(result.success).toBe(true);
		const lines = result.newContent?.split('\n') || [];
		expect(lines[1]).toContain('Column'); // Inserted at line 2 (0-indexed: 1)
	});

	it('should return error for zero rows', () => {
		const content = '';
		const result = insertTable(content, 0, 3);
		expect(result.success).toBe(false);
	});

	it('should return error for invalid line number (exceeds length)', () => {
		const content = 'Line 1';
		const result = insertTable(content, 1, 2, 5);
		expect(result.success).toBe(false);
	});

	it('should not include header when hasHeader is false', () => {
		const content = '';
		const result = insertTable(content, 2, 2, undefined, false);
		expect(result.success).toBe(true);
		expect(result.newContent).not.toContain('Column');
	});

	it('should create table with separator row', () => {
		const content = '';
		const result = insertTable(content, 1, 2);
		expect(result.success).toBe(true);
		const lines = (result.newContent || '').split('\n').filter((l) => l.length > 0);
		// Header + separator + 1 data row
		expect(lines.length).toBe(3);
	});

	it('should return error for invalid line number (zero)', () => {
		const content = 'Line 1';
		const result = insertTable(content, 1, 2, 0);
		expect(result.success).toBe(false);
	});
});
