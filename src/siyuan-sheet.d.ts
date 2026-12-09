/**
 * 宿主 3.9.0 起导出的移动端抽屉 API（siyuan-note/siyuan#21987）。
 *
 * npm 包 siyuan 的类型声明还没有跟上，这里先按上游 petal 的声明补齐用到的两项。
 * 包里将来出现同名声明时，函数声明会合并成重复重载，不需要再改这里；
 * 这里只声明本插件实际传出的字段，不重复导出宿主的 MobileSheetOptions 等类型名。
 */
import type {Dialog} from "siyuan";

type DialogOptions = ConstructorParameters<typeof Dialog>[0];

declare module "siyuan" {
    /**
     * 移动端打开自定义内容的底部抽屉，桌面端以相同的配置打开普通对话框。
     * 移动端使用抽屉尺寸，忽略 width、height 和 positionId。
     */
    export function openMobileSheetDialog(options: DialogOptions & {
        mobileSheet?: {initiallyExpanded?: boolean},
    }): Dialog;

    /** 对象参数的确认框；移动端传入 mobileSheet: true 时使用底部抽屉。 */
    export function confirm(options: {
        title: string,
        text: string,
        confirm?: (dialog?: Dialog) => void,
        isDelete?: boolean,
        mobileSheet?: boolean,
    }): Dialog;
}
