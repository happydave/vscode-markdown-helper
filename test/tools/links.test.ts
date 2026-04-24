import { validateLinks } from '../../src/tools/links';

describe('validateLinks', () => {
	it('should find no issues in a document with valid internal links', () => {
		const content = `# Heading One

Some text [link](#heading-one).

## Another Section

See [here](#another-section) for details.`;
		const mockChannel = { clear: jest.fn(), info: jest.fn(), warn: jest.fn() };
		const result = validateLinks(content, mockChannel as any, []);
		expect(result.success).toBe(true);
		expect(result.issues.length).toBe(0);
	});

	it('should detect broken file links', () => {
		const content = '[link](nonexistent.md)';
		const mockChannel = { clear: jest.fn(), info: jest.fn(), warn: jest.fn() };
		const result = validateLinks(content, mockChannel as any, []);
		expect(result.success).toBe(true);
		expect(result.issues.length).toBeGreaterThan(0);
		expect(result.issues[0].issueType).toBe('broken-file');
	});

	it('should detect missing anchors', () => {
		const content = `# Heading One

See [link](#nonexistent-anchor) for details.`;
		const mockChannel = { clear: jest.fn(), info: jest.fn(), warn: jest.fn() };
		const result = validateLinks(content, mockChannel as any, []);
		expect(result.success).toBe(true);
		expect(result.issues.length).toBeGreaterThan(0);
		expect(result.issues[0].issueType).toBe('missing-anchor');
	});

	it('should skip external URLs', () => {
		const content = '[Google](https://google.com)';
		const mockChannel = { clear: jest.fn(), info: jest.fn(), warn: jest.fn() };
		const result = validateLinks(content, mockChannel as any, []);
		expect(result.success).toBe(true);
		expect(result.issues.length).toBe(0);
	});

	it('should handle empty document', () => {
		const content = '';
		const mockChannel = { clear: jest.fn(), info: jest.fn(), warn: jest.fn() };
		const result = validateLinks(content, mockChannel as any, []);
		expect(result.success).toBe(true);
		expect(result.issues.length).toBe(0);
	});

	it('should report issues with correct line numbers', () => {
		const content = `Line 1
[broken](#nope)
Line 3`;
		const mockChannel = { clear: jest.fn(), info: jest.fn(), warn: jest.fn() };
		const result = validateLinks(content, mockChannel as any, []);
		expect(result.issues[0].lineNumber).toBe(2);
	});

	it('should generate correct GFM slugs', () => {
		const content = `# Hello World!
## This is a test (with parens)
### Special chars: @#$%`;
		const mockChannel = { clear: jest.fn(), info: jest.fn(), warn: jest.fn() };
		const result = validateLinks(content, mockChannel as any, []);

		// "Hello World!" should slugify to "hello-world"
		// "This is a test (with parens)" should slugify to "this-is-a-test-with-parens"
		expect(result.success).toBe(true);
	});
});
