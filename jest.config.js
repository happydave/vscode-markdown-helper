module.exports = {
	preset: 'ts-jest',
	testEnvironment: 'node',
	roots: ['<rootDir>/test'],
	transform: {
		'^.+\\.tsx?$': 'ts-jest',
	},
	moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
	testMatch: ['**/test/**/*.test.ts'],
	collectCoverageFrom: [
		'src/**/*.ts',
		'!src/extension.ts',
	],
	moduleNameMapper: {
		'^vscode$': '<rootDir>/__mocks__/vscode.ts',
	},
};
