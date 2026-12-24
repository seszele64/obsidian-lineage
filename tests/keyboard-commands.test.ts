// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInlineEditorHarness } from './helpers/inline-editor-harness';
import { callSetViewData, fileB } from './helpers/lock-fakes';
import { cancelChanges } from 'src/view/actions/keyboard-shortcuts/helpers/commands/commands/helpers/cancel-changes';
import { saveNodeContent } from 'src/view/actions/keyboard-shortcuts/helpers/commands/commands/helpers/save-node-content';

vi.mock('src/view/actions/inline-editor/expandable-textarea-action', () => ({
    AdjustHeight: () => () => {},
}));

vi.mock(
    'src/obsidian/helpers/inline-editor/helpers/fix-vim-cursor-when-zooming',
    () => ({
        fixVimCursorWhenZooming: () => () => {},
    }),
);

async function expectPaneRestored(pane: any) {
    expect(pane.setViewData).toBe(pane.originalSetViewData);
    await callSetViewData(pane, 'after-cancel');
    expect(pane.originalSetViewData).toHaveBeenCalledWith(
        'after-cancel',
        false,
    );
}

describe('cancelChanges', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it.each([
        { isInSidebar: true, disableAction: 'view/editor/disable-sidebar-editor' },
        { isInSidebar: false, disableAction: 'view/editor/disable-main-editor' },
    ])(
        'confirmed discard skips persistence, clears state and releases locks by identity after a file change (isInSidebar=$isInSidebar)',
        async ({ isInSidebar, disableAction }) => {
            const h = await createInlineEditorHarness({
                isInSidebar,
                disableEdit: true,
            });
            const target = document.createElement('div');
            h.editor.loadNode(target, 'n1');
            h.editor.getEditor().setValue('discarded by cancel');

            h.view.file = fileB;
            cancelChanges(h.view);

            expect(
                h.documentDispatch.mock.calls.filter(
                    ([action]) =>
                        action?.type === 'document/update-node-content',
                ),
            ).toEqual([]);
            expect(h.editor.nodeId).toBeNull();
            expect(target.children.length).toBe(0);
            expect(h.workspace.activeEditor).toBeNull();
            expect(h.viewDispatch).toHaveBeenCalledWith({
                type: disableAction,
            });
            await expectPaneRestored(h.pane);
        },
    );

    it('unconfirmed cancel requests confirmation, keeps editing, and resets confirmation on the next change', async () => {
        const h = await createInlineEditorHarness({
            isInSidebar: true,
            disableEdit: false,
        });
        const target = document.createElement('div');
        h.editor.loadNode(target, 'n1');
        const onNextChangeSpy = vi.spyOn(h.editor, 'onNextChange');

        cancelChanges(h.view);

        expect(h.editor.nodeId).toBe('n1');
        expect(h.documentDispatch).not.toHaveBeenCalled();
        expect(h.viewDispatch).toHaveBeenCalledWith({
            type: 'view/editor/disable/confirm',
            payload: { id: 'n1' },
        });
        expect(onNextChangeSpy).toHaveBeenCalledTimes(1);

        const nextChangeCallback = onNextChangeSpy.mock.calls[0][0];
        nextChangeCallback();

        expect(h.viewDispatch).toHaveBeenCalledWith({
            type: 'view/editor/disable/reset-confirmation',
        });
    });
});

describe('saveNodeContent', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it.each([
        {
            isInSidebar: false,
            disableAction: 'view/editor/disable-main-editor',
        },
        {
            isInSidebar: true,
            disableAction: 'view/editor/disable-sidebar-editor',
        },
    ])(
        'saves the active node, disables the editor and releases locks (isInSidebar=$isInSidebar)',
        async ({ isInSidebar, disableAction }) => {
            const h = await createInlineEditorHarness({ isInSidebar });
            const target = document.createElement('div');
            h.editor.loadNode(target, 'n1');
            h.editor.getEditor().setValue('saved via shortcut');

            saveNodeContent(h.view, true);

            expect(h.documentDispatch).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: 'document/update-node-content',
                    payload: { nodeId: 'n1', content: 'saved via shortcut' },
                }),
            );
            expect(h.viewDispatch).toHaveBeenCalledWith({
                type: disableAction,
                context: { modKey: true },
            });
            expect(h.editor.nodeId).toBeNull();
            expect(target.children.length).toBe(0);
            await expectPaneRestored(h.pane);
        },
    );

    it('does nothing when there is no active node', async () => {
        const h = await createInlineEditorHarness();
        saveNodeContent(h.view);
        expect(h.documentDispatch).not.toHaveBeenCalled();
        expect(h.viewDispatch).not.toHaveBeenCalled();
    });
});
