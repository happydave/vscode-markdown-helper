import * as vscode from 'vscode';

export interface MdHelperSettings {
	openFilesAfterEdit: boolean;
}

const CONFIG_PREFIX = 'md-helper';

let cachedSettings: MdHelperSettings | null = null;

/**
 * Load and validate settings from VS Code configuration.
 * Invalid values fall back to defaults without error or dialog.
 */
export function loadSettings(context: vscode.ExtensionContext): MdHelperSettings {
	const config = vscode.workspace.getConfiguration(CONFIG_PREFIX);

	const openFilesAfterEdit = parseBooleanSetting(
		config.get<boolean | undefined>('openFilesAfterEdit'),
		true
	);

	cachedSettings = { openFilesAfterEdit };
	return cachedSettings;
}

/**
 * Get the current validated settings.
 */
export function getSettings(): MdHelperSettings {
	if (!cachedSettings) {
		throw new Error('Settings not loaded. Call loadSettings() first.');
	}
	return cachedSettings;
}

/**
 * Parse a boolean setting with a default fallback.
 * Invalid values (non-boolean, undefined) return the default.
 */
function parseBooleanSetting(value: unknown | undefined, defaultValue: boolean): boolean {
	if (typeof value === 'boolean') {
		return value;
	}
	return defaultValue;
}

/**
 * Refresh settings from VS Code configuration.
 * Call this when settings change via workspace configuration.
 */
export function refreshSettings(context: vscode.ExtensionContext): MdHelperSettings {
	cachedSettings = null; // Force reload on next getSettings() call
	return loadSettings(context);
}
