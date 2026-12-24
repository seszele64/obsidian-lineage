import { LineageView } from 'src/view/view';
import { MarkdownView } from 'obsidian';

const noop = async () => {};

type LockEntry = {
    original: MarkdownView['setViewData'];
    owners: Set<LineageView>;
};

const paneEntries = new WeakMap<MarkdownView, LockEntry>();
const ownerPanes = new WeakMap<LineageView, Set<MarkdownView>>();
const ownerPlugins = new WeakMap<LineageView, object>();
const pluginOwners = new WeakMap<object, Set<LineageView>>();

export const lockFile = (view: LineageView) => {
    if (!view.file) return;
    const plugin = view.plugin;
    if (plugin) {
        let owners = pluginOwners.get(plugin);
        if (!owners) {
            owners = new Set<LineageView>();
            pluginOwners.set(plugin, owners);
        }
        owners.add(view);
        ownerPlugins.set(view, plugin);
    }
    const existingPanes = ownerPanes.get(view);
    const panes = existingPanes ?? new Set<MarkdownView>();
    if (!existingPanes) ownerPanes.set(view, panes);
    view.plugin.app.workspace.iterateAllLeaves((e) => {
        const leafView = e.view;
        if (leafView instanceof MarkdownView) {
            if (leafView.file === view.file) {
                panes.add(leafView);
                let entry = paneEntries.get(leafView);
                if (!entry) {
                    entry = {
                        original: leafView.setViewData,
                        owners: new Set(),
                    };
                    paneEntries.set(leafView, entry);
                    leafView.setViewData = noop as MarkdownView['setViewData'];
                }
                entry.owners.add(view);
            }
        }
    });
};

export const releaseOwner = (view: LineageView) => {
    const plugin = ownerPlugins.get(view);
    if (plugin) {
        const owners = pluginOwners.get(plugin);
        owners?.delete(view);
        if (owners && owners.size === 0) pluginOwners.delete(plugin);
        ownerPlugins.delete(view);
    }
    const panes = ownerPanes.get(view);
    if (!panes) return;
    ownerPanes.delete(view);
    for (const pane of panes) {
        const entry = paneEntries.get(pane);
        if (!entry) continue;
        entry.owners.delete(view);
        if (entry.owners.size === 0) {
            pane.setViewData = entry.original;
            paneEntries.delete(pane);
        }
    }
};

export const releasePlugin = (plugin: object) => {
    const owners = pluginOwners.get(plugin);
    if (!owners) return;
    pluginOwners.delete(plugin);
    for (const owner of [...owners]) {
        releaseOwner(owner);
    }
};
