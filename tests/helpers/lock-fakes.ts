import { vi } from 'vitest';
import { MarkdownView } from 'obsidian';

export const fileA = { path: 'a.md', basename: 'a', extension: 'md' } as any;
export const fileB = { path: 'b.md', basename: 'b', extension: 'md' } as any;
export const fileC = { path: 'c.md', basename: 'c', extension: 'md' } as any;

export type Pane = MarkdownView & {
    originalSetViewData: ReturnType<typeof vi.fn>;
    received: unknown[][];
};

export function createPane(file: any = fileA): Pane {
    const pane = new MarkdownView();
    pane.file = file;
    const received: unknown[][] = [];
    const original = vi.fn(async (...args: unknown[]) => {
        received.push(args);
    });
    (pane as any).originalSetViewData = original;
    (pane as any).received = received;
    pane.setViewData = original as any;
    return pane as unknown as Pane;
}

export function createWorkspace(panes: MarkdownView[], onIterate?: () => void) {
    let currentLeaves = panes.map((pane) => ({ view: pane }));
    const workspace = {
        activeEditor: null as any,
        _activeEditor: null as any,
        iterateAllLeaves(cb: (leaf: { view: any }) => void) {
            onIterate?.();
            for (const leaf of currentLeaves) cb(leaf);
        },
        removeLeafFor(view: any) {
            currentLeaves = currentLeaves.filter((l) => l.view !== view);
        },
        addLeafFor(view: any) {
            currentLeaves.push({ view });
        },
        setLeaves(views: any[]) {
            currentLeaves = views.map((view) => ({ view }));
        },
    };
    return workspace;
}

export function createLockOwner(workspace: any, file: any = fileA) {
    return {
        file,
        plugin: {
            app: {
                workspace,
            },
        },
    } as any;
}

export async function callSetViewData(pane: MarkdownView, data: string) {
    await pane.setViewData(data, false as any);
}
