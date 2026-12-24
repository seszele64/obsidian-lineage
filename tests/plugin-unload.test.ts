import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Lineage from 'src/main';
import { LineageView } from 'src/view/view';
import { lockFile } from 'src/obsidian/helpers/inline-editor/helpers/lock-file';
import {
    callSetViewData,
    createPane,
    fileA,
    fileB,
} from './helpers/lock-fakes';

const workers = vi.hoisted(() => ({
    minimap: { terminate: vi.fn() },
    rules: { terminate: vi.fn() },
    statusBar: { terminate: vi.fn() },
}));

vi.mock('src/workers/worker-instances', () => ({
    minimapWorker: workers.minimap,
    rulesWorker: workers.rules,
    statusBarWorker: workers.statusBar,
}));

function createPluginWithWorkspace(leaves: any[] = []) {
    const workspace: any = {
        activeEditor: null,
        iterateAllLeaves(cb: (leaf: { view: any }) => void) {
            for (const leaf of leaves) cb(leaf);
        },
    };
    const app: any = { workspace };
    const plugin = new Lineage(app, { id: 'lineage' } as any);
    return { plugin, app, workspace };
}

describe('Lineage.onunload', () => {
    beforeEach(() => {
        workers.minimap.terminate.mockClear();
        workers.rules.terminate.mockClear();
        workers.statusBar.terminate.mockClear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('leaves no locked markdown pane with a noop setViewData', async () => {
        const pane = createPane(fileA);
        const owner = Object.create(LineageView.prototype) as LineageView;
        const leaves = [{ view: pane }, { view: owner }];
        const { plugin } = createPluginWithWorkspace(leaves);
        (owner as any).plugin = plugin;
        (owner as any).file = fileA;
        (owner as any).inlineEditor = { nodeId: 'n1' };

        lockFile(owner as any);
        expect(pane.setViewData).not.toBe(pane.originalSetViewData);

        plugin.onunload();

        expect(pane.setViewData).toBe(pane.originalSetViewData);
        await callSetViewData(pane, 'after-plugin-unload');
        expect(pane.originalSetViewData).toHaveBeenCalledWith(
            'after-plugin-unload',
            false,
        );
    });

    it('releases locks from mixed attached and detached owners on unload', async () => {
        const attachedPane = createPane(fileA);
        const detachedPane = createPane(fileB);
        const attachedOwner = Object.create(
            LineageView.prototype,
        ) as LineageView;
        const detachedOwner = Object.create(
            LineageView.prototype,
        ) as LineageView;
        const leaves = [
            { view: attachedPane },
            { view: detachedPane },
            { view: attachedOwner },
        ];
        const { plugin } = createPluginWithWorkspace(leaves);

        (attachedOwner as any).plugin = plugin;
        (attachedOwner as any).file = fileA;
        (attachedOwner as any).inlineEditor = { nodeId: 'n1' };
        (detachedOwner as any).plugin = plugin;
        (detachedOwner as any).file = fileB;
        (detachedOwner as any).inlineEditor = { nodeId: 'n2' };

        lockFile(attachedOwner as any);
        lockFile(detachedOwner as any);
        expect(attachedPane.setViewData).not.toBe(
            attachedPane.originalSetViewData,
        );
        expect(detachedPane.setViewData).not.toBe(
            detachedPane.originalSetViewData,
        );

        plugin.onunload();

        expect(attachedPane.setViewData).toBe(
            attachedPane.originalSetViewData,
        );
        expect(detachedPane.setViewData).toBe(
            detachedPane.originalSetViewData,
        );
        await callSetViewData(attachedPane, 'after-plugin-unload-attached');
        expect(attachedPane.originalSetViewData).toHaveBeenCalledWith(
            'after-plugin-unload-attached',
            false,
        );
        await callSetViewData(detachedPane, 'after-plugin-unload-detached');
        expect(detachedPane.originalSetViewData).toHaveBeenCalledWith(
            'after-plugin-unload-detached',
            false,
        );
    });

    it('preserves existing timeout and worker cleanup', () => {
        const { plugin } = createPluginWithWorkspace([]);
        const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');
        const timeoutId = setTimeout(() => {}, 60_000);
        (timeoutId as any).unref?.();
        plugin.registerTimeout(timeoutId);

        plugin.onunload();

        expect(clearTimeoutSpy).toHaveBeenCalledWith(timeoutId);
        expect(workers.minimap.terminate).toHaveBeenCalledTimes(1);
        expect(workers.rules.terminate).toHaveBeenCalledTimes(1);
        expect(workers.statusBar.terminate).toHaveBeenCalledTimes(1);
    });

    it('is safe to call repeatedly', () => {
        const { plugin } = createPluginWithWorkspace([]);
        expect(() => {
            plugin.onunload();
            plugin.onunload();
        }).not.toThrow();
    });
});
