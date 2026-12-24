// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attachCloseModalsListener } from 'src/stores/view/subscriptions/attach-close-modals-listener';
import { attachCheckboxListener } from 'src/stores/view/subscriptions/effects/checkbox-listener/attach-checkbox-listener';
import { uiControlsStore } from 'src/stores/view/derived/ui-controls-store';

vi.mock('src/stores/view/derived/ui-controls-store', () => ({
    uiControlsStore: vi.fn(),
}));

function createControlsStoreMock() {
    const subscribers: Array<(controls: any) => void> = [];
    const unsubscribe = vi.fn();
    vi.mocked(uiControlsStore).mockReturnValue({
        subscribe: (cb: (controls: any) => void) => {
            subscribers.push(cb);
            return unsubscribe;
        },
    } as any);
    return { subscribers, unsubscribe };
}

function createView() {
    return {
        contentEl: document.createElement('div'),
        viewStore: { dispatch: vi.fn() },
    } as any;
}

function click(el: HTMLElement) {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));
}

describe('attachCloseModalsListener', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('returns a cleanup that removes the click listener and unsubscribes controls', () => {
        const { subscribers, unsubscribe } = createControlsStoreMock();
        const view = createView();

        const cleanup = attachCloseModalsListener(view);
        expect(typeof cleanup).toBe('function');

        subscribers[0]({ showHistorySidebar: true });
        vi.runAllTimers();
        click(view.contentEl);
        expect(view.viewStore.dispatch).toHaveBeenCalledWith({
            type: 'view/close-modals',
        });

        subscribers[0]({ showSettingsSidebar: true });
        vi.runAllTimers();
        view.viewStore.dispatch.mockClear();

        cleanup();
        click(view.contentEl);

        expect(view.viewStore.dispatch).not.toHaveBeenCalledWith({
            type: 'view/close-modals',
        });
        expect(unsubscribe).toHaveBeenCalledTimes(1);
    });

    it('prevents a deferred close-modal attach scheduled before teardown from adding a listener afterwards', () => {
        const { subscribers, unsubscribe } = createControlsStoreMock();
        const view = createView();

        const cleanup = attachCloseModalsListener(view);
        subscribers[0]({ showHistorySidebar: true });

        cleanup();
        vi.runAllTimers();
        click(view.contentEl);

        expect(view.viewStore.dispatch).not.toHaveBeenCalledWith({
            type: 'view/close-modals',
        });
        expect(unsubscribe).toHaveBeenCalledTimes(1);
    });
});

describe('attachCheckboxListener', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('returns a cleanup that removes its change listener', () => {
        const view = createView();
        const addSpy = vi.spyOn(view.contentEl, 'addEventListener');
        const removeSpy = vi.spyOn(view.contentEl, 'removeEventListener');

        const cleanup = attachCheckboxListener(view);
        expect(typeof cleanup).toBe('function');

        const changeCall = addSpy.mock.calls.find(
            ([event]) => event === 'change',
        );
        expect(changeCall).toBeDefined();
        const listener = changeCall![1];

        cleanup();

        expect(removeSpy).toHaveBeenCalledWith('change', listener);
    });
});
