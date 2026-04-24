import { renumberHeadings, promoteHeading, demoteHeading } from '../../src/tools/heading';

describe('renumberHeadings', () => {
	it('should renumber H1 headings sequentially', () => {
		const content = '# Foo\n# Bar\n# Baz';
		const result = renumberHeadings(content);
		expect(result.success).toBe(true);
		expect(result.newContent).toBe('# 1 Foo\n# 2 Bar\n# 3 Baz');
		expect(result.linesChanged).toBe(3);
	});

	it('should reset numbering per parent heading', () => {
		const content = '# H1 A\n## H2 A1\n## H2 A2\n# H1 B\n## H2 B1';
		const result = renumberHeadings(content);
		expect(result.success).toBe(true);
		expect(result.newContent).toBe('# 1 H1 A\n## 1 H2 A1\n## 2 H2 A2\n# 2 H1 B\n## 1 H2 B1');
	});

	it('should preserve heading text content', () => {
		const content = '# Section with special chars & numbers 5';
		const result = renumberHeadings(content);
		expect(result.newContent).toBe('# 1 Section with special chars & numbers 5');
	});

	it('should handle empty document', () => {
		const content = '';
		const result = renumberHeadings(content);
		expect(result.success).toBe(true);
		expect(result.linesChanged).toBe(0);
	});

	it('should handle mixed heading levels', () => {
		const content = '# H1\n## H2.1\n### H3.1\n### H3.2\n## H2.2';
		const result = renumberHeadings(content);
		expect(result.newContent).toBe('# 1 H1\n## 1 H2.1\n### 1 H3.1\n### 2 H3.2\n## 2 H2.2');
	});

	it('should handle document with no headings', () => {
		const content = 'Just some text\nNo headings here';
		const result = renumberHeadings(content);
		expect(result.success).toBe(true);
		expect(result.linesChanged).toBe(0);
	});
});

describe('promoteHeading', () => {
	it('should promote H2 to H1', () => {
		const content = 'Line 1\n## Section Two';
		const result = promoteHeading(content, 2);
		expect(result.success).toBe(true);
		expect(result.newContent).toBe('Line 1\n# Section Two');
	});

	it('should return error for H1 promotion', () => {
		const content = '# Top Level';
		const result = promoteHeading(content, 1);
		expect(result.success).toBe(false);
		expect(result.message).toContain('already an H1');
	});

	it('should return error for invalid line number (zero)', () => {
		const content = '## Section';
		const result = promoteHeading(content, 0);
		expect(result.success).toBe(false);
	});

	it('should return error for invalid line number (exceeds length)', () => {
		const content = '## Section';
		const result = promoteHeading(content, 5);
		expect(result.success).toBe(false);
	});

	it('should return error for non-heading line', () => {
		const content = 'Just plain text';
		const result = promoteHeading(content, 1);
		expect(result.success).toBe(false);
		expect(result.message).toContain('not a heading');
	});
});

describe('demoteHeading', () => {
	it('should demote H1 to H2', () => {
		const content = '# Top Level';
		const result = demoteHeading(content, 1);
		expect(result.success).toBe(true);
		expect(result.newContent).toBe('## Top Level');
	});

	it('should return error for H6 demotion', () => {
		const content = '###### Deep';
		const result = demoteHeading(content, 1);
		expect(result.success).toBe(false);
		expect(result.message).toContain('already an H6');
	});

	it('should return error for invalid line number', () => {
		const content = '## Section';
		const result = demoteHeading(content, -1);
		expect(result.success).toBe(false);
	});

	it('should return error for non-heading line', () => {
		const content = 'Not a heading';
		const result = demoteHeading(content, 1);
		expect(result.success).toBe(false);
		expect(result.message).toContain('not a heading');
	});
});
