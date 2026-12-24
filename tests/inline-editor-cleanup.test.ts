// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MarkdownView } from 'obsidian';
import { createInlineEditorHarness } from './helpers/inline-editor-harness';
import { callSetViewData, fileA, fileB } from './helpers/lock-fakes';

const fixVim = vi.hoisted(() => ({ fn: vi.fn() }));

vi.mock('src/view/actions/inline-editor/expandable-textarea-action', () => ({
    AdjustHeight: () => () => {},
}));

vi.mock(
    'src/obsidian/helpers/inline-editor/helpers/fix-vim-cursor-when-zooming',
    () => ({
        fixVimCursorWhenZooming: fixVim.fn,
    }),
);

function focusinListenerCalls(spy: ReturnType<typeof vi.spyOn>) {
    return spy.mock.calls.filter(([event]) => event === 'focusin');
}

async function expectPaneRestored(pane: any) {
    expect(pane.setViewData).toBe(pane.originalSetViewData);
    await callSetViewData(pane, 'after-cleanup');
    expect(pane.originalSetViewData).toHaveBeenCalledWith(
        'after-cleanup',
        false,
    );
}

describe('InlineEditor cleanup', () => {
    beforeEach(() => {
        fixVim.fn.mockReset();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('discarding via unloadNode(undefined, true) skips persistence, clears state and releases locks by identity after the owner changes file', async () => {
        const subscriptionCleanup = vi.fn();
        fixVim.fn.mockReturnValue(subscriptionCleanup);
        const h = await createInlineEditorHarness({ isInSidebar: false });
        const target = document.createElement('div');
        const addSpy = vi.spyOn(target, 'addEventListener');
        const removeSpy = vi.spyOn(target, 'removeEventListener');

        h.editor.loadNode(target, 'n1');
        h.editor.getEditor().setValue('discarded content');
        const focusinListener = focusinListenerCalls(addSpy)[0][1];
        expect(h.workspace.activeEditor).not.toBeNull();

        h.view.file = fileB;
        h.editor.unloadNode(undefined, true);

        expect(
            h.documentDispatch.mock.calls.filter(
                ([action]) =>
                    action?.type === 'document/update-node-content',
            ),
        ).toEqual([]);
        expect(h.editor.nodeId).toBeNull();
        expect(target.children.length).toBe(0);
        expect(removeSpy).toHaveBeenCalledWith('focusin', focusinListener);
        expect(subscriptionCleanup).toHaveBeenCalledTimes(1);
        expect(h.workspace.activeEditor).toBeNull();
        await expectPaneRestored(h.pane);
    });

    it('treats unloadNode for a non-active node as a no-op', async () => {
        const subscriptionCleanup = vi.fn();
        fixVim.fn.mockReturnValue(subscriptionCleanup);
        const h = await createInlineEditorHarness({ isInSidebar: false });
        const target = document.createElement('div');
        const addSpy = vi.spyOn(target, 'addEventListener');
        const removeSpy = vi.spyOn(target, 'removeEventListener');

        h.editor.loadNode(target, 'n1');
        h.editor.getEditor().setValue('kept content');
        const focusinListener = focusinListenerCalls(addSpy)[0][1];

        h.editor.unloadNode('n2', true);

        expect(h.editor.nodeId).toBe('n1');
        expect(target.children.length).toBe(1);
        expect(h.documentDispatch).not.toHaveBeenCalled();
        expect(removeSpy).not.toHaveBeenCalledWith(
            'focusin',
            focusinListener,
        );
        expect(subscriptionCleanup).not.toHaveBeenCalled();
        expect(h.workspace.activeEditor).not.toBeNull();
        expect(h.pane.setViewData).not.toBe(h.pane.originalSetViewData);
    });

    it('cleans up and releases locks when the internal file unload rejects, keeping the rejection observable', async () => {
        const subscriptionCleanup = vi.fn();
        fixVim.fn.mockReturnValue(subscriptionCleanup);
        const h = await createInlineEditorHarness({ isInSidebar: false });
        const target = document.createElement('div');
        const addSpy = vi.spyOn(target, 'addEventListener');
        const removeSpy = vi.spyOn(target, 'removeEventListener');

        h.editor.loadNode(target, 'n1');
        h.editor.getEditor().setValue('unsaved content');
        await h.editor.loadFile(fileA);
        const focusinListener = focusinListenerCalls(addSpy)[0][1];

        const failure = new Error('internal unload failed');
        const unloadSpy = vi
            .spyOn(MarkdownView.prototype, 'onUnloadFile')
            .mockRejectedValue(failure);

        await expect(h.editor.unloadFile()).rejects.toBe(failure);

        expect(unloadSpy).toHaveBeenCalledTimes(1);
        expect(unloadSpy).toHaveBeenCalledWith(fileA);
        expect(h.editor.nodeId).toBeNull();
        expect(target.children.length).toBe(0);
        expect(removeSpy).toHaveBeenCalledWith('focusin', focusinListener);
        expect(subscriptionCleanup).toHaveBeenCalledTimes(1);
        expect(h.workspace.activeEditor).toBeNull();
        await expectPaneRestored(h.pane);
    });

    it('keeps the original internal unload rejection and releases locks when a cleanup callback throws', async () => {
        const cleanupFailure = new Error('subscription cleanup failed');
        const subscriptionCleanup = vi.fn(() => {
            throw cleanupFailure;
        });
        fixVim.fn.mockReturnValue(subscriptionCleanup);
        const h = await createInlineEditorHarness({ isInSidebar: false });
        const target = document.createElement('div');
        const addSpy = vi.spyOn(target, 'addEventListener');
        const removeSpy = vi.spyOn(target, 'removeEventListener');

        h.editor.loadNode(target, 'n1');
        h.editor.getEditor().setValue('unsaved content');
        await h.editor.loadFile(fileA);
        const focusinListener = focusinListenerCalls(addSpy)[0][1];

        const failure = new Error('internal unload failed');
        vi.spyOn(MarkdownView.prototype, 'onUnloadFile').mockRejectedValue(
            failure,
        );

        await expect(h.editor.unloadFile()).rejects.toBe(failure);

        expect(h.editor.nodeId).toBeNull();
        expect(target.children.length).toBe(0);
        expect(removeSpy).toHaveBeenCalledWith('focusin', focusinListener);
        expect(subscriptionCleanup).toHaveBeenCalledTimes(1);
        expect(h.workspace.activeEditor).toBeNull();
        await expectPaneRestored(h.pane);
    });

    it('keeps the original internal unload rejection and continues cleanup when listener removal throws', async () => {
        const cleanupFailure = new Error('listener cleanup failed');
        const subscriptionCleanup = vi.fn();
        fixVim.fn.mockReturnValue(subscriptionCleanup);
        const h = await createInlineEditorHarness({ isInSidebar: false });
        const target = document.createElement('div');
        const addSpy = vi.spyOn(target, 'addEventListener');
        const realRemove = target.removeEventListener.bind(target);
        const removeSpy = vi
            .spyOn(target, 'removeEventListener')
            .mockImplementation((...args: any[]) => {
                if (args[0] === 'focusin') throw cleanupFailure;
                return (realRemove as any)(...args);
            });

        h.editor.loadNode(target, 'n1');
        h.editor.getEditor().setValue('unsaved content');
        await h.editor.loadFile(fileA);
        const focusinListener = focusinListenerCalls(addSpy)[0][1];

        const failure = new Error('internal unload failed');
        vi.spyOn(MarkdownView.prototype, 'onUnloadFile').mockRejectedValue(
            failure,
        );

        await expect(h.editor.unloadFile()).rejects.toBe(failure);

        expect(h.editor.nodeId).toBeNull();
        expect(target.children.length).toBe(0);
        expect(removeSpy).toHaveBeenCalledWith('focusin', focusinListener);
        expect(subscriptionCleanup).toHaveBeenCalledTimes(1);
        expect(h.workspace.activeEditor).toBeNull();
        await expectPaneRestored(h.pane);
    });

    it('unloadFile on the normal path persists content, clears state and releases locks', async () => {
        const h = await createInlineEditorHarness();
        const target = document.createElement('div');
        const addSpy = vi.spyOn(target, 'addEventListener');
        const removeSpy = vi.spyOn(target, 'removeEventListener');

        h.editor.loadNode(target, 'n1');
        h.editor.getEditor().setValue('saved on close');
        await h.editor.loadFile(fileA);
        const focusinListener = focusinListenerCalls(addSpy)[0][1];

        await h.editor.unloadFile();

        expect(h.documentDispatch).toHaveBeenCalledWith(
            expect.objectContaining({
                type: 'document/update-node-content',
                payload: { nodeId: 'n1', content: 'saved on close' },
            }),
        );
        expect(h.editor.nodeId).toBeNull();
        expect(target.children.length).toBe(0);
        expect(removeSpy).toHaveBeenCalledWith('focusin', focusinListener);
        expect(h.workspace.activeEditor).toBeNull();
        await expectPaneRestored(h.pane);
    });

    it('loading another node saves and cleans up the previous node before activating the next one', async () => {
        const h = await createInlineEditorHarness();
        const firstTarget = document.createElement('div');
        const secondTarget = document.createElement('div');

        h.editor.loadNode(firstTarget, 'n1');
        h.editor.getEditor().setValue('n1 edited');
        h.editor.loadNode(secondTarget, 'n2');

        expect(h.documentDispatch).toHaveBeenCalledWith(
            expect.objectContaining({
                type: 'document/update-node-content',
                payload: { nodeId: 'n1', content: 'n1 edited' },
            }),
        );
        expect(firstTarget.children.length).toBe(0);
        expect(h.editor.nodeId).toBe('n2');
        expect(secondTarget.children.length).toBe(1);
        expect(h.pane.setViewData).not.toBe(h.pane.originalSetViewData);
    });
});
