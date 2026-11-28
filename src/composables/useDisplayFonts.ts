/// 课表字号设置的响应式外壳：读 localStorage → 写 :root 上的四个 CSS 变量 → 存回去。
///
/// 做法与 useTheme 一致（buildCssVariables / syncRootCssVariables / watch(deep)），
/// 目的是让「改设置」只改变量、不重建组件：卡片的 font-size 是 calc(原值 * var(--fs-…))，
/// 变量一变浏览器自己重算样式，课表与设置页的预览在同一次绘制里一起更新。
import { computed, ref, watch } from "vue";

import {
  DEFAULT_DISPLAY_FONTS,
  DISPLAY_FONTS_STORAGE_KEY,
  FONT_KEYS,
  FONT_LABELS,
  buildFontCssVariables,
  hasEnlargedFonts,
  normalizeFontStep,
  parseDisplayFonts,
  serializeDisplayFonts,
  type DisplayFonts,
  type FontKey
} from "@/utils/displayFonts";

function loadFromStorage(): DisplayFonts {
  if (typeof localStorage === "undefined") return { ...DEFAULT_DISPLAY_FONTS };
  try {
    return parseDisplayFonts(localStorage.getItem(DISPLAY_FONTS_STORAGE_KEY));
  } catch {
    return { ...DEFAULT_DISPLAY_FONTS };
  }
}

function saveToStorage(fonts: DisplayFonts) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(DISPLAY_FONTS_STORAGE_KEY, serializeDisplayFonts(fonts));
  } catch {
    /* 存不进去（隐私模式、配额满）不该让界面报错：这一次的设置在本次运行里仍然生效 */
  }
}

const displayFonts = ref<DisplayFonts>(loadFromStorage());

function syncRootCssVariables(fonts: DisplayFonts) {
  if (typeof document === "undefined" || !document.documentElement) return;
  Object.entries(buildFontCssVariables(fonts)).forEach(([name, value]) => {
    document.documentElement.style.setProperty(name, value);
  });
}

// 模块一加载就同步一次：冷启动的第一帧就是用户上次设的字号，不会先按 100% 画一下再跳。
syncRootCssVariables(displayFonts.value);

watch(
  displayFonts,
  (value) => {
    saveToStorage(value);
    syncRootCssVariables(value);
  },
  { deep: true }
);

/// 有任何一项被放大。1 节高的卡片只有 34px 内容高度，放大后放不下「名称两行 + 地点 + 节次」，
/// 用它决定要不要少显示一行（见 CourseBlock 的 .is-text-enlarged 规则）。
const fontsEnlarged = computed(() => hasEnlargedFonts(displayFonts.value));

export function useDisplayFonts() {
  const setFont = (key: FontKey, step: number) => {
    const next = normalizeFontStep(step);
    if (displayFonts.value[key] === next) return;
    displayFonts.value = { ...displayFonts.value, [key]: next };
  };

  const resetAll = () => {
    displayFonts.value = { ...DEFAULT_DISPLAY_FONTS };
  };

  /// 设置页入口上的一行摘要。单项改动才写细节，多项只报数量 —— 四个都写上去会把入口卡片
  /// 的右侧撑成两行甚至溢出（真机 393px 宽，entry-value 是 nowrap）。
  const summary = computed(() => {
    const changed = FONT_KEYS.filter((key) => displayFonts.value[key] !== DEFAULT_DISPLAY_FONTS[key]);
    if (changed.length === 0) return "全部标准";
    if (changed.length === 1) return `${FONT_LABELS[changed[0]]} ${displayFonts.value[changed[0]]}%`;
    return `${changed.length} 项已调整`;
  });

  return { displayFonts, fontsEnlarged, setFont, resetAll, summary };
}
