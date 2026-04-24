import * as vscode from 'vscode';
import { loadSettings } from './config.js';
import { lmTools } from './tools/lmTools.js';

let outputChannel: vscode.LogOutputChannel;

export function activate(context: vscode.ExtensionContext) {
outputChannel = vscode.window.createOutputChannel('Markdown Helper', { log: true });
context.subscriptions.push(outputChannel);
outputChannel.info('Markdown Helper extension activated.');

const settings = loadSettings(context);
outputChannel.debug(`Settings loaded: openFilesAfterEdit=${settings.openFilesAfterEdit}`);

for (const { name, tool } of lmTools) {
const disposable = (vscode.lm as any).registerTool(name, tool);
context.subscriptions.push(disposable);
outputChannel.info(`Registered LM tool: ${name}`);
}

outputChannel.info('All tools registered successfully.');
}

export function deactivate() {
outputChannel.info('Markdown Helper extension deactivated.');
outputChannel.dispose();
}
