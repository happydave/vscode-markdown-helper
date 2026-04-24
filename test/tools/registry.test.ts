import { registerTool, getRegisteredTools, buildSystemPrompt, validateMarkdownFile, clearToolRegistry } from '../../src/tools/registry';

describe('registerTool', () => {
	beforeEach(() => {
		clearToolRegistry();
	});

	it('should add a tool to the registry', () => {
		const before = getRegisteredTools().length;
		registerTool({
			name: 'test-tool',
			description: 'A test tool',
			parameters: {
				type: 'object',
				properties: {},
				required: [],
			},
		});
		expect(getRegisteredTools().length).toBe(before + 1);
	});

	it('should allow registering multiple tools', () => {
		const before = getRegisteredTools().length;
		registerTool({
			name: 'tool-a',
			description: 'Tool A',
			parameters: { type: 'object', properties: {}, required: [] },
		});
		registerTool({
			name: 'tool-b',
			description: 'Tool B',
			parameters: { type: 'object', properties: {}, required: [] },
		});
		expect(getRegisteredTools().length).toBe(before + 2);
	});
});

describe('getRegisteredTools', () => {
	beforeEach(() => {
		clearToolRegistry();
	});

	it('should return a copy of the registry, not the original', () => {
		const tools = getRegisteredTools();
		tools.push({
			name: 'injected-tool',
			description: '',
			parameters: { type: 'object', properties: {}, required: [] },
		});
		expect(getRegisteredTools().length).toBe(tools.length - 1);
	});

	it('should return empty array when no tools registered', () => {
		const tools = getRegisteredTools();
		expect(Array.isArray(tools)).toBe(true);
		expect(tools.length).toBe(0);
	});
});

describe('buildSystemPrompt', () => {
	beforeEach(() => {
		clearToolRegistry();
	});

	it('should return default message when no tools registered', () => {
		const prompt = buildSystemPrompt();
		expect(prompt).toBe('No tools available.');
	});

	it('should include tool name and description in prompt', () => {
		registerTool({
			name: 'my-test-tool',
			description: 'Does something useful.',
			parameters: { type: 'object', properties: {}, required: [] },
		});
		const prompt = buildSystemPrompt();
		expect(prompt).toContain('### my-test-tool');
		expect(prompt).toContain('Does something useful.');
	});

	it('should include parameter details in prompt', () => {
		registerTool({
			name: 'param-tool',
			description: 'A tool with params.',
			parameters: {
				type: 'object',
				properties: {
					filename: { type: 'string', description: 'The file path' },
				},
				required: ['filename'],
			},
		});
		const prompt = buildSystemPrompt();
		expect(prompt).toContain('`filename`');
		expect(prompt).toContain('(string)');
		expect(prompt).toContain('The file path');
	});

	it('should include common parameters section', () => {
		registerTool({
			name: 'simple-tool',
			description: 'Simple.',
			parameters: { type: 'object', properties: {}, required: [] },
		});
		const prompt = buildSystemPrompt();
		expect(prompt).toContain('## Common Parameters');
		expect(prompt).toContain('filename');
		expect(prompt).toContain('1-indexed');
	});

	it('should include multiple tools separated by blank lines', () => {
		registerTool({
			name: 'tool-one',
			description: 'First tool.',
			parameters: { type: 'object', properties: {}, required: [] },
		});
		registerTool({
			name: 'tool-two',
			description: 'Second tool.',
			parameters: { type: 'object', properties: {}, required: [] },
		});
		const prompt = buildSystemPrompt();
		expect(prompt).toContain('### tool-one');
		expect(prompt).toContain('### tool-two');
	});
});

describe('validateMarkdownFile', () => {
	beforeEach(() => {
		clearToolRegistry();
	});

	it('should return true for .md files', () => {
		expect(validateMarkdownFile('readme.md')).toBe(true);
	});

	it('should return true for .MD files (case insensitive)', () => {
		expect(validateMarkdownFile('notes.MD')).toBe(true);
	});

	it('should return false for non-markdown files', () => {
		expect(validateMarkdownFile('script.ts')).toBe(false);
	});

	it('should return false for .txt files', () => {
		expect(validateMarkdownFile('document.txt')).toBe(false);
	});

	it('should handle empty string', () => {
		expect(validateMarkdownFile('')).toBe(false);
	});

	it('should handle filenames with multiple dots', () => {
		expect(validateMarkdownFile('my.file.md')).toBe(true);
		expect(validateMarkdownFile('my.file.txt')).toBe(false);
	});
});
