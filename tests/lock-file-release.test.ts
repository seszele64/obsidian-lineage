import { describe, expect, it } from 'vitest';
import { lockFile } from 'src/obsidian/helpers/inline-editor/helpers/lock-file';
import { unlockFile } from 'src/obsidian/helpers/inline-editor/helpers/unlock-file';
import {
    callSetViewData,
    createLockOwner,
    createPane,
    createWorkspace,
    fileA,
    fileB,
    fileC,
    type Pane,
} from './helpers/lock-fakes';

async function expectProtected(pane: Pane) {
    expect(pane.setViewData).not.toBe(pane.originalSetViewData);
    await callSetViewData(pane, 'while-locked');
    expect(pane.originalSetViewData).not.toHaveBeenCalled();
}

async function expectRestored(pane: Pane) {
    expect(pane.setViewData).toBe(pane.originalSetViewData);
    await callSetViewData(pane, 'after-unlock');
    expect(pane.originalSetViewData).toHaveBeenCalledWith(
        'after-unlock',
        false,
    );
}

describe('lockFile / unlockFile', () => {
    it('protects markdown panes sharing the owner file and leaves other files untouched', async () => {
        const paneA = createPane(fileA);
        const paneB = createPane(fileB);
        const workspace = createWorkspace([paneA, paneB]);
        const owner = createLockOwner(workspace, fileA);

        lockFile(owner);

        await expectProtected(paneA);
        await callSetViewData(paneB, 'other-file');
        expect(paneB.originalSetViewData).toHaveBeenCalledWith(
            'other-file',
            false,
        );

        unlockFile(owner);
        await expectRestored(paneA);
    });

    it('repeated lock by the same owner preserves and restores the true original setViewData', async () => {
        const pane = createPane(fileA);
        const workspace = createWorkspace([pane]);
        const owner = createLockOwner(workspace, fileA);

        lockFile(owner);
        lockFile(owner);
        lockFile(owner);

        await expectProtected(pane);

        unlockFile(owner);

        await expectRestored(pane);
    });

    it('keeps a pane protected until the last owner releases it, regardless of unlock order (property)', async () => {
        for (const ownerCount of [1, 2, 3, 4]) {
            for (const reverse of [false, true]) {
                const pane = createPane(fileA);
                const workspace = createWorkspace([pane]);
                const owners = Array.from({ length: ownerCount }, () =>
                    createLockOwner(workspace, fileA),
                );

                for (const owner of owners) lockFile(owner);

                const releaseOrder = reverse
                    ? [...owners].reverse()
                    : [...owners];
                for (const owner of releaseOrder.slice(0, -1)) {
                    unlockFile(owner);
                    await expectProtected(pane);
                }

                unlockFile(releaseOrder[releaseOrder.length - 1]);
                await expectRestored(pane);
            }
        }
    });

    it('treats repeated unlock and unlock without a prior lock as safe no-ops', async () => {
        const pane = createPane(fileA);
        const workspace = createWorkspace([pane]);
        const owner = createLockOwner(workspace, fileA);

        expect(() => unlockFile(owner)).not.toThrow();
        expect(pane.setViewData).toBe(pane.originalSetViewData);

        lockFile(owner);
        unlockFile(owner);
        expect(() => unlockFile(owner)).not.toThrow();
        expect(() => unlockFile(owner)).not.toThrow();

        await expectRestored(pane);
    });

    it('restores a locked pane by identity after the pane changes file, without touching a pane that has the new file', async () => {
        const paneA = createPane(fileA);
        const paneB = createPane(fileB);
        const workspace = createWorkspace([paneA, paneB]);
        const owner = createLockOwner(workspace, fileA);

        lockFile(owner);
        paneA.file = fileB;

        unlockFile(owner);

        await expectRestored(paneA);
        await callSetViewData(paneB, 'new-file-pane');
        expect(paneB.originalSetViewData).toHaveBeenCalledWith(
            'new-file-pane',
            false,
        );
    });

    it('restores a locked pane by identity after the owner changes file, without touching a pane that has the new file', async () => {
        const paneA = createPane(fileA);
        const paneB = createPane(fileB);
        const workspace = createWorkspace([paneA, paneB]);
        const owner = createLockOwner(workspace, fileA);

        lockFile(owner);
        owner.file = fileB;

        unlockFile(owner);

        await expectRestored(paneA);
        await callSetViewData(paneB, 'owner-new-file-pane');
        expect(paneB.originalSetViewData).toHaveBeenCalledWith(
            'owner-new-file-pane',
            false,
        );
    });

    it('restores a locked pane by identity when the pane file becomes null', async () => {
        const paneA = createPane(fileA);
        const workspace = createWorkspace([paneA]);
        const owner = createLockOwner(workspace, fileA);

        lockFile(owner);
        paneA.file = null;

        unlockFile(owner);

        await expectRestored(paneA);
    });

    it('restores a locked pane by identity when the owner file becomes null', async () => {
        const paneA = createPane(fileA);
        const workspace = createWorkspace([paneA]);
        const owner = createLockOwner(workspace, fileA);

        lockFile(owner);
        owner.file = null;

        unlockFile(owner);

        await expectRestored(paneA);
    });

    it('restores a locked pane when both the pane file and owner file change to the same other file', async () => {
        const paneA = createPane(fileA);
        const workspace = createWorkspace([paneA]);
        const owner = createLockOwner(workspace, fileA);

        lockFile(owner);
        owner.file = fileC;
        paneA.file = fileC;

        unlockFile(owner);

        await expectRestored(paneA);
    });

    it('locks nothing when the owner has no file, even for panes with a null file', async () => {
        const pane = createPane(null);
        const workspace = createWorkspace([pane]);
        const owner = createLockOwner(workspace, null);

        lockFile(owner);

        expect(pane.setViewData).toBe(pane.originalSetViewData);
        await callSetViewData(pane, 'no-file');
        expect(pane.originalSetViewData).toHaveBeenCalledWith(
            'no-file',
            false,
        );
        expect(() => unlockFile(owner)).not.toThrow();
    });

    it('protects panes added to the workspace when the owner locks again after the pane set changes', async () => {
        const paneA = createPane(fileA);
        const paneB = createPane(fileA);
        const workspace = createWorkspace([paneA]);
        const owner = createLockOwner(workspace, fileA);

        lockFile(owner);
        await expectProtected(paneA);
        expect(paneB.setViewData).toBe(paneB.originalSetViewData);

        workspace.addLeafFor(paneB);
        lockFile(owner);

        await expectProtected(paneA);
        await expectProtected(paneB);

        unlockFile(owner);
        await expectRestored(paneA);
        await expectRestored(paneB);
    });

    it('treats an empty workspace and a removed leaf as safe no-ops, restoring a pane locked before removal', async () => {
        const emptyWorkspace = createWorkspace([]);
        const emptyOwner = createLockOwner(emptyWorkspace, fileA);
        expect(() => lockFile(emptyOwner)).not.toThrow();
        expect(() => unlockFile(emptyOwner)).not.toThrow();

        const pane = createPane(fileA);
        const workspace = createWorkspace([pane]);
        const owner = createLockOwner(workspace, fileA);
        lockFile(owner);
        workspace.removeLeafFor(pane);

        expect(() => unlockFile(owner)).not.toThrow();
        await expectRestored(pane);
    });
});
