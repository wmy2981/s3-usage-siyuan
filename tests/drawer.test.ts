import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";

/**
 * 宿主替身：`native` 是宿主导出的原生抽屉入口，旧版本宿主没有这个导出（为 undefined）。
 */
const host = vi.hoisted(() => ({
    frontend: "mobile",
    native: undefined as undefined | ((options: unknown) => unknown),
    confirm: vi.fn(),
    destroy: vi.fn(),
}));

vi.mock("siyuan", () => ({
    getFrontend: () => host.frontend,
    confirm: host.confirm,
    // 用取值函数跟随 host.native，模拟“有导出”与“没有导出”两种宿主
    get openMobileSheetDialog() {
        return host.native;
    },
    Dialog: class {
        readonly options: unknown;
        readonly element: unknown;

        constructor(options: unknown) {
            this.options = options;
            const listeners = new Map<string, unknown>();
            const sheet = {
                style: {} as Record<string, string>,
                classList: {add: vi.fn()},
                querySelector: () => undefined,
                querySelectorAll: () => [],
                prepend: vi.fn(),
                addEventListener: vi.fn((type: string, handler: unknown) => listeners.set(type, handler)),
                removeEventListener: vi.fn((type: string) => listeners.delete(type)),
            };
            this.element = {
                classList: {add: vi.fn(), contains: () => false},
                querySelector: (selector: string) => selector === ".b3-dialog__container" ? sheet : undefined,
            };
        }

        destroy(): void {
            host.destroy();
        }
    },
}));

import {confirmToRemove, isMobileFrontend, openMobileSheet} from "../src/ui/drawer";

/** 自绘回退只借宿主的样式类，但绑定时要往对话框与抽屉上挂监听、改样式，这里补上最小的一组宿主对象。 */
function stubHostDom(): void {
    vi.stubGlobal("document", {createElement: () => ({className: "", setAttribute: vi.fn(), remove: vi.fn()})});
    vi.stubGlobal("MutationObserver", class {
        observe(): void {
        }

        disconnect(): void {
        }
    });
    vi.stubGlobal("window", {
        innerHeight: 800,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    });
}

describe("mobile sheet entry", () => {
    beforeEach(() => {
        host.destroy.mockReset();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("hands the dialog to the native sheet when the host exports it", () => {
        const nativeDialog = {element: {}};
        host.native = vi.fn(() => nativeDialog);
        const options = {title: "usage", content: "<div></div>"};

        const sheet = openMobileSheet(options);

        expect(host.native).toHaveBeenCalledWith(options);
        expect(sheet.dialog).toBe(nativeDialog);
        // 原生抽屉的清理在宿主手里，不返回自绘回退的清理函数
        expect(sheet.dispose).toBeUndefined();
    });

    it("falls back to the self-drawn drawer when the host does not export it", () => {
        stubHostDom();
        host.native = undefined;
        const options = {title: "usage", content: "<div></div>"};

        const sheet = openMobileSheet(options);

        expect(host.native).toBeUndefined();
        expect(sheet.dispose).toBeTypeOf("function");
        const dialog = sheet.dialog as unknown as {options: unknown; element: {classList: {add: unknown}}};
        expect(dialog.options).toBe(options);
        const add = dialog.element.classList.add as unknown as ReturnType<typeof vi.fn>;
        expect(add).toHaveBeenCalledWith("mobile-bottom-sheet-dialog");
        sheet.dispose?.();
        sheet.dialog.destroy();
        expect(host.destroy).toHaveBeenCalledOnce();
    });

    it("asks for a sheet confirm only on a mobile host that exports it", () => {
        const onConfirm = () => {};
        host.native = vi.fn();

        host.frontend = "mobile";
        confirmToRemove("title", "text", onConfirm);
        expect(host.confirm).toHaveBeenLastCalledWith({title: "title", text: "text", confirm: onConfirm, isDelete: true, mobileSheet: true});

        // 桌面端即使宿主支持抽屉，也保持原来的居中确认框
        host.frontend = "desktop";
        confirmToRemove("title", "text", onConfirm);
        expect(host.confirm).toHaveBeenLastCalledWith("title", "text", onConfirm, undefined, true);

        // 移动端遇到旧版本宿主：位置参数，不能把对象当成标题传出去
        host.native = undefined;
        host.frontend = "browser-mobile";
        confirmToRemove("title", "text", onConfirm);
        expect(host.confirm).toHaveBeenLastCalledWith("title", "text", onConfirm, undefined, true);
    });

    it("treats the app and the mobile browser as mobile frontends", () => {
        host.frontend = "mobile";
        expect(isMobileFrontend()).toBe(true);
        host.frontend = "browser-mobile";
        expect(isMobileFrontend()).toBe(true);
        host.frontend = "desktop-window";
        expect(isMobileFrontend()).toBe(false);
    });
});
