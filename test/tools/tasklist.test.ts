import { toggleTaskList } from '../../src/tools/tasklist';

describe('toggleTaskList', () => {
	it('should toggle unchecked to checked at specific line', () => {
		const content = '- [ ] Task one\n- [x] Task two';
		const result = toggleTaskList(content, 1);
		expect(result.success).toBe(true);
		expect(result.newContent).toBe('- [x] Task one\n- [x] Task two');
		expect(result.itemsToggled).toBe(1);
	});

	it('should toggle checked to unchecked at specific line', () => {
		const content = '- [ ] Task one\n- [x] Task two';
		const result = toggleTaskList(content, 2);
		expect(result.success).toBe(true);
		expect(result.newContent).toBe('- [ ] Task one\n- [ ] Task two');
	});

	it('should toggle all task items when no line number given', () => {
		const content = '- [ ] Task one\n- [x] Task two\n- [ ] Task three';
		const result = toggleTaskList(content);
		expect(result.success).toBe(true);
		expect(result.itemsToggled).toBe(3);
	});

	it('should skip task-like lines inside code blocks', () => {
		const content = '```\n- [ ] Inside code block\n```\n- [ ] Real task';
		const result = toggleTaskList(content);
		expect(result.success).toBe(true);
		expect(result.itemsToggled).toBe(1); // Only the real task, not the one in code block
	});

	it('should return error for invalid line number (zero)', () => {
		const content = '- [ ] Task';
		const result = toggleTaskList(content, 0);
		expect(result.success).toBe(false);
	});

	it('should return error for invalid line number (exceeds length)', () => {
		const content = '- [ ] Task';
		const result = toggleTaskList(content, 5);
		expect(result.success).toBe(false);
	});

	it('should not modify non-task lines', () => {
		const content = 'Just plain text\n- [x] A task';
		const result = toggleTaskList(content, 1);
		expect(result.success).toBe(true);
		expect(result.itemsToggled).toBe(0);
	});

	it('should handle empty document', () => {
		const content = '';
		const result = toggleTaskList(content);
		expect(result.success).toBe(true);
		expect(result.itemsToggled).toBe(0);
	});

	it('should handle mixed indentation', () => {
		const content = '  - [ ] Indented task';
		const result = toggleTaskList(content, 1);
		expect(result.success).toBe(true);
		expect(result.newContent).toBe('  - [x] Indented task');
	});

	it('should return newContent for writing back', () => {
		const content = '- [ ] Task';
		const result = toggleTaskList(content, 1);
		expect(result.newContent).toBeDefined();
		expect(typeof result.newContent).toBe('string');
	});
});
