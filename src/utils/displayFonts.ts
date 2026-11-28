/// 课表里四类文字的字号档位：课程名称 / 课程地点 / 任课教师 / 课程节次。
///
/// 四者各自独立，互不影响 —— 用户的要求是「改一项，其余三项画面不变」。之所以能做到，
/// 是因为每一项都单独存一个百分比、单独写成一个 CSS 变量，卡片里每个选择器各自相乘；
/// 一旦把倍率加到卡片的**基础** font-size 上，挂在它下面的 0.9em（地点/教师）就会跟着动。
///
/// 这里只放纯逻辑（无 vue、无 DOM），命令行测试直接加载它；响应式那一层在
/// src/composables/useDisplayFonts.ts。

/// 五个档位。数值就是百分比，界面上的「小 / 标准 / 较大 / 大 / 特大」只是它的标签。
export const FONT_STEPS = [90, 100, 110, 120, 130] as const;
export type FontStep = (typeof FONT_STEPS)[number];

export type FontKey = "name" | "location" | "teacher" | "period";

export interface DisplayFonts {
  name: FontStep;
  location: FontStep;
  teacher: FontStep;
  period: FontStep;
}

export const FONT_KEYS: readonly FontKey[] = ["name", "location", "teacher", "period"];

export const FONT_LABELS: Record<FontKey, string> = {
  name: "课程名称",
  location: "课程地点",
  teacher: "任课教师",
  period: "课程节次"
};

/// 档位在界面上的名字，下标与 FONT_STEPS 一一对应。
export const FONT_STEP_LABELS: Record<FontStep, string> = {
  90: "小",
  100: "标准",
  110: "较大",
  120: "大",
  130: "特大"
};

export const DEFAULT_FONT_STEP: FontStep = 100;

export const DEFAULT_DISPLAY_FONTS: DisplayFonts = {
  name: DEFAULT_FONT_STEP,
  location: DEFAULT_FONT_STEP,
  teacher: DEFAULT_FONT_STEP,
  period: DEFAULT_FONT_STEP
};

/// 与 course-mngr-theme 平行的独立键：字体和主题正交，换预设不该把字号重置掉。
export const DISPLAY_FONTS_STORAGE_KEY = "course-mngr-display-fonts";

export const FONT_CSS_VARIABLES: Record<FontKey, string> = {
  name: "--fs-course-name",
  location: "--fs-course-location",
  teacher: "--fs-course-teacher",
  period: "--fs-course-period"
};

/// 把任意输入收敛成合法档位：不在五档里的（0、95、200、null、"abc"…）一律回到标准。
/// 数值字符串（"110"）是允许的 —— localStorage 被人手改过也不会把界面弄坏。
export function normalizeFontStep(value: unknown): FontStep {
  const numeric =
    typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  return (FONT_STEPS as readonly number[]).includes(numeric) ? (numeric as FontStep) : DEFAULT_FONT_STEP;
}

export function normalizeDisplayFonts(input: unknown): DisplayFonts {
  const source = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  return {
    name: normalizeFontStep(source.name),
    location: normalizeFontStep(source.location),
    teacher: normalizeFontStep(source.teacher),
    period: normalizeFontStep(source.period)
  };
}

/// localStorage 里的原始字符串 → 合法的四项配置。坏 JSON、缺字段、越界值都走默认。
export function parseDisplayFonts(raw: string | null | undefined): DisplayFonts {
  if (!raw) return { ...DEFAULT_DISPLAY_FONTS };
  try {
    return normalizeDisplayFonts(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_DISPLAY_FONTS };
  }
}

export function serializeDisplayFonts(fonts: DisplayFonts): string {
  return JSON.stringify(normalizeDisplayFonts(fonts));
}

/// 百分比 → CSS 里的倍率。100 就是 1，也就是「和没加这个功能时一样」。
export function scaleOf(step: FontStep): string {
  return String(step / 100);
}

export function buildFontCssVariables(fonts: DisplayFonts): Record<string, string> {
  const normalized = normalizeDisplayFonts(fonts);
  return {
    [FONT_CSS_VARIABLES.name]: scaleOf(normalized.name),
    [FONT_CSS_VARIABLES.location]: scaleOf(normalized.location),
    [FONT_CSS_VARIABLES.teacher]: scaleOf(normalized.teacher),
    [FONT_CSS_VARIABLES.period]: scaleOf(normalized.period)
  };
}

/// 有任何一项被放大（> 100%）。1 节高的小卡片放不下三行时，靠它决定要不要少显示一行。
export function hasEnlargedFonts(fonts: DisplayFonts): boolean {
  const normalized = normalizeDisplayFonts(fonts);
  return FONT_KEYS.some((key) => normalized[key] > DEFAULT_FONT_STEP);
}
