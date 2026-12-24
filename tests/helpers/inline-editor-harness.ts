import { vi } from 'vitest';
import { InlineEditor } from 'src/obsidian/helpers/inline-editor/inline-editor';
import { createPane, fileA } from './lock-fakes';
import { installDomHelpers } from './dom';

export type HarnessOptions = {
    file?: any;
    pane?: ReturnType<typeof createPane>;
    contents?: Record<string, string>;
    isInSidebar?: boolean;
    activeNodeId?: string;
    disableEdit?: boolean;
};

export async function createInlineEditorHarness(options: HarnessOptions = {}) {
    installDomHelpers();

    const ownerFile = options.file === undefined ? fileA : options.file;
    const pane = options.pane ?? createPane(ownerFile);

    const contents = options.contents ?? {
        n1: 'first node content',
        n2: 'second node content',
    };
    const documentContent: Record<string, { content: string }> = {};
    for (const [id, content] of Object.entries(contents)) {
        documentContent[id] = { content };
    }
    const documentState = { document: { content: documentContent } };
    const documentDispatch = vi.fn();
    const documentStore = {
        getValue: () => documentState,
        subscribe: (cb: (value: any) => void) => {
            cb(documentState);
            return () => {};
        },
        dispatch: documentDispatch,
    };

    const editing = {
        isInSidebar: options.isInSidebar ?? true,
        activeNodeId: options.activeNodeId ?? 'n1',
    };
    const pendingConfirmation = {
        disableEdit: options.disableEdit ?? false,
    };
    const viewState: any = {
        document: {
            editing,
            pendingConfirmation,
            activeNode: options.activeNodeId ?? 'n1',
        },
    };
    const viewDispatch = vi.fn();
    const viewStore = {
        getValue: () => viewState,
        subscribe: (cb: (value: any) => void) => {
            cb(viewState);
            return () => {};
        },
        dispatch: viewDispatch,
    };

    let activeEditor: any = null;
    const leaves: any[] = [{ view: pane }];
    const workspace: any = {
        get activeEditor() {
            return activeEditor;
        },
        set activeEditor(value: any) {
            activeEditor = value;
        },
        get _activeEditor() {
            return activeEditor;
        },
        set _activeEditor(value: any) {
            activeEditor = value;
        },
        iterateAllLeaves(cb: (leaf: { view: any }) => void) {
            for (const leaf of [...leaves]) cb(leaf);
        },
        removeLeafFor(view: any) {
            const index = leaves.findIndex((l) => l.view === view);
            if (index >= 0) leaves.splice(index, 1);
        },
    };

    const contentEl = document.createElement('div');
    const containerEl = document.createElement('div');
    const plugin: any = {
        app: { workspace },
        settings: {
            getValue: () => ({
                view: {
                    fontSize: 16,
                    h1FontSize_em: 1.5,
                    cardWidth: 400,
                    nodeIndentationWidth: 16,
                    cardsGap: 8,
                    zoomLevel: 1,
                    theme: { inactiveNodeOpacity: 0.5 },
                },
            }),
        },
    };
    const view: any = {
        file: ownerFile,
        plugin,
        documentStore,
        viewStore,
        contentEl,
        container: containerEl,
        isActive: false,
        rulesProcessor: { onRulesUpdate: vi.fn() },
        zoomFactor: 1,
    };

    const editor = new InlineEditor(view);
    view.inlineEditor = editor;
    await editor.onload();

    return {
        view,
        editor,
        pane,
        workspace,
        leaves,
        documentStore,
        documentDispatch,
        viewStore,
        viewDispatch,
        documentState,
        viewState,
        contentEl,
        containerEl,
        plugin,
    };
}
