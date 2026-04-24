const mockOutputChannel = {
	info: jest.fn(),
	warn: jest.fn(),
	error: jest.fn(),
	debug: jest.fn(),
	trace: jest.fn(),
	log: jest.fn(),
	clear: jest.fn(),
	show: jest.fn(),
	hide: jest.fn(),
	dispose: jest.fn(),
};

const mockUri = {
	scheme: 'file',
	authority: '',
	path: '',
	query: '',
	fragment: '',
	with: jest.fn(),
	toJSON: jest.fn(),
};

module.exports = {
	window: {
		createOutputChannel: jest.fn(() => mockOutputChannel),
		showErrorMessage: jest.fn(),
		showInformationMessage: jest.fn(),
		showTextDocument: jest.fn().mockResolvedValue({}),
	},
	workspace: {
		getConfiguration: jest.fn(() => ({ get: jest.fn() })),
		getWorkspaceFolder: jest.fn(),
		openTextDocument: jest.fn().mockResolvedValue({}),
		fs: {
			readFile: jest.fn(),
			writeFile: jest.fn(),
			rename: jest.fn(),
			stat: jest.fn(),
			delete: jest.fn(),
		},
		workspaceFolders: [],
	},
	commands: {
		registerCommand: jest.fn(),
	},
	Uri: {
		joinPath: jest.fn((base, ...paths) => ({
			scheme: 'file',
			authority: '',
			path: `${base.path}/${paths.join('/')}`,
			query: '',
			fragment: '',
			with: jest.fn(),
			toJSON: jest.fn(),
		})),
	},
};
