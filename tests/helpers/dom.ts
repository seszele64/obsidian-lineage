export function installDomHelpers() {
    const proto = HTMLElement.prototype as any;
    if (!proto.addClasses) {
        proto.addClasses = function (...classes: (string | undefined)[]) {
            this.classList.add(...classes.filter(Boolean));
            return this;
        };
    }
    if (!proto.empty) {
        proto.empty = function () {
            while (this.firstChild) this.removeChild(this.firstChild);
            return this;
        };
    }
    if (!proto.toggleClass) {
        proto.toggleClass = function (cls: string, active?: boolean) {
            this.classList.toggle(cls, active);
            return this;
        };
    }
}
