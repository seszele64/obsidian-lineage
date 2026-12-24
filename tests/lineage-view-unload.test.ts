// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TextFileView } from 'obsidian';
import { LineageView } from 'src/view/view';
import { installDomHelpers } from './helpers/dom';

vi.mock('src/workers/worker-instances', () => ({
    minimapWorker: { terminate: vi.fn() },
    rulesWorker: { terminate: vi.fn() },
    statusBarWorker: { terminate: vi.fn() },
}));

function createFakeLineageView(unloadFile: ReturnType<typeof vi.fn>) {
    installDomHelpers();
    const view = Object.create(LineageView.prototype) as any;
    const workspace = {
        activeLeaf: null,
        getActiveFile: () => null,
        getActiveViewOfType: () => null,
        getLeavesOfType: () => [],
        iterateAllLeaves: (_cb: any) => {},
    };
    const app = { workspace };
    view.component = null;
    view.contentEl = document.createElement('div');
    view.onDestroyCallbacks = new Set();
    view.inlineEditor = { unloadFile };
    view.app = app;
    view.plugin = {
        app,
        store: { dispatch: vi.fn(), getValue: () => ({}) },
    };
    view.viewStore = { dispatch: vi.fn(), getValue: () => ({}) };
    view.documentStore = {
        dispatch: vi.fn(),
        getValue: () => ({ document: { content: {} } }),
    };
    return view;
}

describe('LineageView.onUnloadFile lifecycle', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('does not call the base TextFileView.onUnloadFile hook when inline editor unload rejects', async () => {
        const failure = new Error('inline unload failed');
        const unloadFile = vi.fn().mockRejectedValue(failure);
        const view = createFakeLineageView(unloadFile);
        const callbackA = vi.fn();
        const callbackB = vi.fn();
        view.onDestroyCallbacks = new Set([callbackA, callbackB]);
        const baseSpy = vi.spyOn(TextFileView.prototype, 'onUnloadFile');

        await expect(view.onUnloadFile()).rejects.toBe(failure);

        expect(unloadFile).toHaveBeenCalledTimes(1);
        expect(callbackA).toHaveBeenCalledTimes(1);
        expect(callbackB).toHaveBeenCalledTimes(1);
        expect(baseSpy).not.toHaveBeenCalled();
    });

    it('continues destroy callbacks after one throws without masking the original unload rejection', async () => {
        const failure = new Error('inline unload failed');
        const cleanupFailure = new Error('destroy callback failed');
        const unloadFile = vi.fn().mockRejectedValue(failure);
        const view = createFakeLineageView(unloadFile);
        const before = vi.fn();
        const throwing = vi.fn(() => {
            throw cleanupFailure;
        });
        const after = vi.fn();
        view.onDestroyCallbacks = new Set([before, throwing, after]);
        const baseSpy = vi.spyOn(TextFileView.prototype, 'onUnloadFile');

        await expect(view.onUnloadFile()).rejects.toBe(failure);

        expect(before).toHaveBeenCalledTimes(1);
        expect(throwing).toHaveBeenCalledTimes(1);
        expect(after).toHaveBeenCalledTimes(1);
        expect(baseSpy).not.toHaveBeenCalled();
    });

    it('does not call the base TextFileView.onUnloadFile hook on a successful unload', async () => {
        const unloadFile = vi.fn().mockResolvedValue(undefined);
        const view = createFakeLineageView(unloadFile);
        const callback = vi.fn();
        view.onDestroyCallbacks = new Set([callback]);
        const baseSpy = vi.spyOn(TextFileView.prototype, 'onUnloadFile');

        await expect(view.onUnloadFile()).resolves.toBeUndefined();

        expect(unloadFile).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledTimes(1);
        expect(baseSpy).not.toHaveBeenCalled();
    });
});
