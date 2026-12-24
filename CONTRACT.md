# Contract: Inline editor workspace patch restoration and cleanup

## Promise
The inline editor temporarily protects Markdown panes sharing its file; every editing exit restores those panes to their original `setViewData` and releases its listeners, without replacing the editor or changing activation.

## Interface
Observable existing boundaries only; no new public APIs are required for test convenience.
- `lockFile(view)` / `unlockFile(view)`
- `InlineEditor.loadNode`, `unloadNode`, `unloadFile`
- `cancelChanges`, `saveNodeContent`
- `Lineage.onunload`
- `onViewMount` returned cleanup set; `attachCheckboxListener` / `attachCloseModalsListener` returned cleanups
- `setActiveLeaf`, `createSetViewState` (unchanged characterization/regression)

## Behaviours — changed/new (red-first)
1. **Identity-based idempotent release.** Locking records target Markdown panes by identity, not by later path lookup. Repeated locks preserve the true original `setViewData`. Repeated unlock is safe. If owners overlap, a target stays protected until the last owner releases it; the original is then restored.
2. **File changes.** Restoration succeeds when a locked pane changes file, the owner changes file, or either file becomes null.
3. **Discard cleanup.** `unloadNode(undefined, true)` and confirmed `cancelChanges` skip persistence but clear node/DOM/listener/subscription/active-editor state and release locks. Non-active-node mismatch stays a no-op.
4. **Failure cleanup.** If internal file unload rejects, locks are released and listeners cleaned; the rejection remains observable. This must not introduce any base/`super.onUnloadFile` lifecycle call.
5. **Plugin unload.** `Lineage.onunload` leaves no locked Markdown pane with a noop `setViewData`, preserving existing timeout/worker cleanup.
6. **Discarded listener cleanups.** `onViewMount` returns the cleanup functions from both listener helpers. Teardown removes both listeners and unsubscribes controls; a deferred close-modal attach scheduled before teardown cannot add a listener afterwards.

## Regression baseline — expected green before change
Save cleanup, node switching, normal close/file-switch transitions and editor-disable paths remain behaviorally unchanged. `setActiveLeaf` suppression for a target Lineage view with truthy `inlineEditor.nodeId` is characterized only; `createSetViewState` is unchanged.

## Examples (input → expected)
| Scenario | Expected |
|---|---|
| Lock pane twice, unlock once | True original restored; noop is not restored |
| Locked pane or owner changes file, then unlock | Restored by identity |
| Two owners lock same pane; one unlocks | Still locked; original restored on last unlock |
| Active node discarded | No save; full cleanup and release |
| Internal unload rejects | Cleanup still runs; rejection surfaces |
| View unmounts before deferred modal attach | No listener added after teardown |

## Errors
Missing file, empty workspace, removed leaf, repeated unlock and repeated cleanup are safe no-ops. Cleanup must not mask the original unload rejection.

## Test boundaries
Unit tests use existing observable boundaries and fakes: function invocation/identity, DOM listener counts, cleanup callbacks, and lifecycle rejection effects. Do not assert private fields, sentinel names, or internal registries.

Live repro (record blocker if harness unavailable): put **B** into editor state—verify B's Lineage view has a truthy active inline editor—switch focus to **A**, then attempt to activate **B**. Record whether B activates. Do not edit activation code. Separately compare close versus file-switch before any future base-hook change.

All new behavior tests go red first. Regression-baseline and activation-characterization checks are expected green.

## Out of scope
Changing tab activation, adding a close-vs-switch classifier, introducing base lifecycle calls, replacing the editor, changing lock targeting scope, or fixing unrelated listeners.
