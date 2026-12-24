// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    watchCleanup: vi.fn(),
    uiSubscribers: [] as Array<(controls: any) => void>,
    uiUnsubscribe: vi.fn(),
}));

vi.mock('src/stores/view/subscriptions/helpers/is-empty-document', () => ({
    isEmptyDocument: vi.fn(() => false),
}));
vi.mock('src/stores/view/subscriptions/actions/enable-edit-mode', () => ({
    enableEditMode: vi.fn(),
}));
vi.mock('src/stores/view/subscriptions/effects/focus-container', () => ({
    focusContainer: vi.fn(),
}));
vi.mock('src/stores/view/subscriptions/effects/css-variables/apply-font-size', () => ({
    applyFontSize: vi.fn(),
}));
vi.mock('src/stores/view/subscriptions/effects/css-variables/apply-css-color', () => ({
    applyCssColor: vi.fn(),
}));
vi.mock('src/stores/view/subscriptions/effects/css-variables/apply-card-width', () => ({
    applyCardWidth: vi.fn(),
}));
vi.mock('src/stores/view/subscriptions/effects/css-variables/apply-zoom-level', () => ({
    applyZoomLevel: vi.fn(),
}));
vi.mock('src/stores/view/subscriptions/actions/view/set-initial-active-node', () => ({
    setInitialActiveNode: vi.fn(),
}));
vi.mock(
    'src/stores/view/subscriptions/effects/mark-unresolved-links/mark-unresolved-links',
    () => ({
        markUnresolvedLinks: vi.fn(),
    }),
);
vi.mock('src/stores/view/subscriptions/event-listeners/attach-hover-preview-listener', () => ({
    attachHoverPreviewListener: vi.fn(),
}));
vi.mock('src/stores/view/subscriptions/event-listeners/attach-wheel-scroll-listener', () => ({
    attachWheelScrollListener: vi.fn(),
}));
vi.mock('src/stores/view/subscriptions/effects/css-variables/apply-cards-gap', () => ({
    applyCardsGap: vi.fn(),
}));
vi.mock('src/stores/view/subscriptions/actions/load-pinned-nodes-to-document', () => ({
    loadPinnedNodesToDocument: vi.fn(),
}));
vi.mock('src/stores/view/subscriptions/effects/css-variables/apply-card-indentation-width', () => ({
    applyCardIndentationWidth: vi.fn(),
}));
vi.mock('src/stores/view/subscriptions/effects/view-size/watch-view-size', () => ({
    watchViewSize: vi.fn(() => mocks.watchCleanup),
}));
vi.mock('src/stores/view/subscriptions/effects/css-variables/apply-inactive-node-opacity', () => ({
    applyInactiveNodeOpacity: vi.fn(),
}));
vi.mock('src/stores/view/subscriptions/actions/view/load-collapsed-sections-from-settings', () => ({
    loadCollapsedSectionsFromSettings: vi.fn(),
}));
vi.mock('src/stores/view/subscriptions/effects/css-variables/apply-headings-font-size', () => ({
    applyHeadingsFontSize: vi.fn(),
}));
vi.mock('src/stores/view/derived/ui-controls-store', () => ({
    uiControlsStore: () => ({
        subscribe: (cb: (controls: any) => void) => {
            mocks.uiSubscribers.push(cb);
            return mocks.uiUnsubscribe;
        },
    }),
}));

import { onViewMount } from 'src/stores/view/subscriptions/on-view-mount';

function createMountView() {
    const contentEl = document.createElement('div');
    const view: any = {
        file: { path: 'a.md' },
        contentEl,
        container: contentEl,
        isActive: false,
        zoomFactor: 1,
        plugin: {
            statusBar: { updateAll: vi.fn() },
            settings: {
                getValue: () => ({
                    view: {
                        fontSize: 16,
                        h1FontSize_em: 1.5,
                        theme: { inactiveNodeOpacity: 0.5 },
                        cardWidth: 400,
                        nodeIndentationWidth: 16,
                        cardsGap: 8,
                        zoomLevel: 1,
                    },
                }),
            },
        },
        documentStore: {
            getValue: () => ({ document: { content: {} } }),
            dispatch: vi.fn(),
        },
        viewStore: {
            getValue: () => ({}),
            dispatch: vi.fn(),
        },
        rulesProcessor: { onRulesUpdate: vi.fn() },
    };
    return view;
}

describe('onViewMount', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        mocks.watchCleanup.mockClear();
        mocks.uiUnsubscribe.mockClear();
        mocks.uiSubscribers.length = 0;
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('returns cleanups that remove both listeners, unsubscribe controls and cancel a pending deferred close-modal attach', () => {
        const view = createMountView();
        const addSpy = vi.spyOn(view.contentEl, 'addEventListener');
        const removeSpy = vi.spyOn(view.contentEl, 'removeEventListener');

        const cleanups = onViewMount(view);
        const cleanupFunctions = Array.from(cleanups as Iterable<() => void>);

        const checkboxAdd = addSpy.mock.calls.find(
            ([event]) => event === 'change',
        );
        expect(checkboxAdd).toBeDefined();

        mocks.uiSubscribers[0]({ showHistorySidebar: true });
        vi.runAllTimers();
        const clickAdd = addSpy.mock.calls.find(
            ([event]) => event === 'click',
        );
        expect(clickAdd).toBeDefined();

        mocks.uiSubscribers[0]({ showSettingsSidebar: true });

        for (const cleanup of cleanupFunctions) cleanup();

        expect(removeSpy).toHaveBeenCalledWith('change', checkboxAdd![1]);
        expect(removeSpy).toHaveBeenCalledWith('click', clickAdd![1]);
        expect(mocks.uiUnsubscribe).toHaveBeenCalledTimes(1);
        expect(mocks.watchCleanup).toHaveBeenCalledTimes(1);

        vi.runAllTimers();
        view.contentEl.dispatchEvent(
            new MouseEvent('click', { bubbles: true, button: 0 }),
        );

        expect(view.viewStore.dispatch).not.toHaveBeenCalledWith({
            type: 'view/close-modals',
        });
    });
});
