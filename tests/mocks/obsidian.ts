class FakeEditor {
    private content = '';
    cursor = { line: 0, ch: 0 };
    focused = false;

    getValue() {
        return this.content;
    }
    setValue(value: string) {
        this.content = value;
    }
    getCursor() {
        return this.cursor;
    }
    setCursor(cursor: { line: number; ch: number }) {
        this.cursor = cursor;
    }
    lastLine() {
        return this.content.split('\n').length - 1;
    }
    getLine(line: number) {
        return this.content.split('\n')[line] ?? '';
    }
    focus() {
        this.focused = true;
    }
}

export class Component {
    load() {}
    unload() {}
    $destroy() {}
    register(_cb: any) {}
    registerEvent(_e: any) {}
}

export class TextFileView extends Component {
    containerEl: any;
    app: any;
    workspace: any;
    history: any;
    file: any = null;
    data = '';
    leaf: any;
    contentEl: any;
    loadedFiles: any[] = [];
    unloadedFiles: any[] = [];

    constructor(opts: any = {}) {
        super();
        this.containerEl = opts.containerEl ?? null;
        this.app = opts.app;
        this.workspace = opts.workspace;
        this.history = opts.history;
        this.leaf = opts.leaf;
        this.contentEl = opts.contentEl ?? null;
    }
    addAction(_icon: any, _title: any, _cb: any) {}
    getViewType() {
        return 'text';
    }
    getDisplayText() {
        return '';
    }
    clear() {}
    getIcon() {
        return '';
    }
    onOpen(_file: any): Promise<void> {
        return Promise.resolve();
    }
    onClose(): Promise<void> {
        return Promise.resolve();
    }
    async onLoadFile(file: any) {
        this.loadedFiles.push(file);
    }
    async onUnloadFile(file: any) {
        this.unloadedFiles.push(file);
    }
    save() {}
    requestSave() {}
    setViewData(_data: string, _clear?: boolean) {}
    getViewData() {
        return this.data;
    }
}

export class MarkdownView extends TextFileView {
    editor = new FakeEditor();
    private mode = 'source';
    setViewDataCalls: string[] = [];

    constructor(opts: any = {}) {
        super(opts);
    }
    setViewData(data: string, _clear?: boolean) {
        this.setViewDataCalls.push(data);
        this.editor.setValue(data);
    }
    getViewData() {
        return this.editor.getValue();
    }
    getMode() {
        return this.mode;
    }
    async setState(state: any, _opts?: any) {
        if (state?.mode) this.mode = state.mode;
    }
    async onLoadFile(file: any) {
        this.loadedFiles.push(file);
    }
    async onUnloadFile(file: any) {
        this.unloadedFiles.push(file);
    }
}

export class Plugin {
    app: any;
    manifest: any;
    constructor(app?: any, manifest?: any) {
        this.app = app;
        this.manifest = manifest;
    }
    onunload() {}
    register(fn: any) {
        return fn;
    }
    registerView(_type: any, _factory: any) {}
    addRibbonIcon(_icon: any, _title: any, _cb: any) {
        return {};
    }
    addCommand(_cmd: any) {
        return {};
    }
    registerMarkdownPostProcessor(_fn: any) {}
    async loadData() {
        return {};
    }
    async saveData(_d: any) {}
    addStatusBarItem() {
        return {};
    }
    registerEvent(_e: any) {}
    registerDomEvent(_el: any, _ev: any, _cb: any) {}
    registerInterval(_id: any) {}
}

export class WorkspaceLeaf {
    view: any;
    constructor() {}
    getViewState() {
        return { type: '', state: {} } as any;
    }
    setViewState(_state: any): Promise<void> {
        return Promise.resolve();
    }
    openFile() {
        return Promise.resolve();
    }
}

export class TFile {
    path = '';
    basename = '';
    name = '';
    extension = 'md';
    stat = { ctime: 0, mtime: 0, size: 0 };
    vault: any;
    parent: any;
}

export class ViewState {}
export class Notice {
    constructor(_msg?: string) {}
}
export class ItemView extends Component {
    containerEl: any;
    contentEl: any;
}
export class Modal {}
export class Menu {}
export class Editor {}
export type EditorPosition = any;

export const debounce = <T extends (...a: any[]) => any>(fn: T, _ms = 0) => {
    const wrapped = (...args: any[]) => fn(...args);
    (wrapped as any).cancel = () => {};
    return wrapped as unknown as T;
};
export const setIcon = () => {};
export const addIcon = () => {};
export const requestUrl = async () => ({});
export const normalizePath = (p: string) => p;
export const apiVersion = '1.7.2';
export const Platform = { isDesktopApp: true, isMobile: false };
export function sanitizeHTMLToDom(html: string) {
    return html;
}
