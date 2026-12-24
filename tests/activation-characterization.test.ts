import { describe, expect, it, vi } from 'vitest';
import { LineageView, LINEAGE_VIEW_TYPE } from 'src/view/view';
import { setActiveLeaf } from 'src/obsidian/patches/set-active-leaf';
import { createSetViewState } from 'src/obsidian/patches/create-set-view-state';

vi.mock('src/workers/worker-instances', () => ({
    minimapWorker: { terminate: vi.fn() },
    rulesWorker: { terminate: vi.fn() },
    statusBarWorker: { terminate: vi.fn() },
}));

function createLineageLeaf(nodeId: string | null) {
    const view = Object.create(LineageView.prototype) as any;
    view.inlineEditor = { nodeId };
    return { view } as any;
}

describe('setActiveLeaf characterization', () => {
    it('suppresses activation for a target Lineage view with a truthy inlineEditor.nodeId', () => {
        const next = vi.fn();
        const wrapped = setActiveLeaf(next);
        const leaf = createLineageLeaf('active-node');

        const result = wrapped(leaf, { focus: true });

        expect(next).not.toHaveBeenCalled();
        expect(result).toBeUndefined();
    });

    it('forwards activation when inlineEditor.nodeId is null or empty', () => {
        for (const nodeId of [null, '']) {
            const context = { tag: 'workspace' };
            const next = vi.fn(function (this: any, leaf: any, param: any) {
                expect(this).toBe(context);
                return 'forwarded';
            });
            const wrapped = setActiveLeaf(next);
            const leaf = createLineageLeaf(nodeId);
            const param = { focus: true };

            const result = wrapped.call(context, leaf, param);

            expect(next).toHaveBeenCalledWith(leaf, param);
            expect(result).toBe('forwarded');
        }
    });

    it('forwards activation for non-Lineage views even when they resemble an editing Lineage view', () => {
        const next = vi.fn(() => 'forwarded');
        const wrapped = setActiveLeaf(next);
        const leaf = { view: { inlineEditor: { nodeId: 'n1' } } } as any;
        const param = { focus: true };

        const result = wrapped(leaf, param);

        expect(next).toHaveBeenCalledWith(leaf, param);
        expect(result).toBe('forwarded');
    });

    it('forwards activation when the leaf has no view', () => {
        const next = vi.fn(() => 'forwarded');
        const wrapped = setActiveLeaf(next);
        const leaf = { view: null } as any;

        const result = wrapped(leaf, { focus: true });

        expect(next).toHaveBeenCalledWith(leaf, { focus: true });
        expect(result).toBe('forwarded');
    });
});

describe('createSetViewState unchanged characterization', () => {
    function createWrapped(plugin: any) {
        const context = { tag: 'leaf' };
        const next = vi.fn(function (this: any, state: any, ...rest: any[]) {
            expect(this).toBe(context);
            expect(rest).toEqual(['rest-1', 'rest-2']);
            return 'next-result';
        });
        const wrapped = createSetViewState(plugin)(next);
        return { wrapped, next, context };
    }

    it('rewrites markdown state to lineage when the path is tracked as lineage and there is no inlineEditor flag', () => {
        const plugin = {
            viewType: {
                'doc.md': { viewType: LINEAGE_VIEW_TYPE },
            },
        } as any;
        const { wrapped, next, context } = createWrapped(plugin);
        const state = { type: 'markdown', state: { file: 'doc.md' } } as any;

        const result = wrapped.call(context, state, 'rest-1', 'rest-2');

        expect(result).toBe('next-result');
        expect(next).toHaveBeenCalledTimes(1);
        expect(next.mock.calls[0][0]).toEqual({
            type: LINEAGE_VIEW_TYPE,
            state: { file: 'doc.md' },
        });
        expect(next.mock.calls[0][0].type).not.toBe('markdown');
    });

    it('keeps markdown state unchanged when state.state.inlineEditor is set', () => {
        const plugin = {
            viewType: {
                'doc.md': { viewType: LINEAGE_VIEW_TYPE },
            },
        } as any;
        const { wrapped, next, context } = createWrapped(plugin);
        const state = {
            type: 'markdown',
            state: { file: 'doc.md', inlineEditor: true },
        } as any;

        const result = wrapped.call(context, state, 'rest-1', 'rest-2');

        expect(result).toBe('next-result');
        expect(next).toHaveBeenCalledWith(state, 'rest-1', 'rest-2');
    });

    it('keeps markdown state unchanged when the path is not tracked as lineage', () => {
        for (const viewTypeMap of [
            {},
            { 'doc.md': { viewType: 'markdown' } },
            { 'other.md': { viewType: LINEAGE_VIEW_TYPE } },
        ]) {
            const plugin = { viewType: viewTypeMap } as any;
            const { wrapped, next, context } = createWrapped(plugin);
            const state = {
                type: 'markdown',
                state: { file: 'doc.md' },
            } as any;

            wrapped.call(context, state, 'rest-1', 'rest-2');

            expect(next).toHaveBeenCalledWith(state, 'rest-1', 'rest-2');
        }
    });

    it('keeps non-markdown state unchanged even when the path is tracked as lineage', () => {
        const plugin = {
            viewType: {
                'doc.md': { viewType: LINEAGE_VIEW_TYPE },
            },
        } as any;
        const { wrapped, next, context } = createWrapped(plugin);
        const state = { type: LINEAGE_VIEW_TYPE, state: { file: 'doc.md' } } as any;

        wrapped.call(context, state, 'rest-1', 'rest-2');

        expect(next).toHaveBeenCalledWith(state, 'rest-1', 'rest-2');
    });

    it('keeps state unchanged when the file path is missing', () => {
        const plugin = {
            viewType: {
                'doc.md': { viewType: LINEAGE_VIEW_TYPE },
            },
        } as any;
        const { wrapped, next, context } = createWrapped(plugin);
        const state = { type: 'markdown', state: {} } as any;

        wrapped.call(context, state, 'rest-1', 'rest-2');

        expect(next).toHaveBeenCalledWith(state, 'rest-1', 'rest-2');
    });
});
