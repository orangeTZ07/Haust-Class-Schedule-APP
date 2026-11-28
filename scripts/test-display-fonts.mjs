// 课表文字字号：四类各自独立，改一项不能带上其他三项。
//
// 这一组断言盯三件事：
//   1. 纯逻辑（档位收敛、存储解析、CSS 变量）—— 直接加载 src/utils/displayFonts.ts 跑；
//   2. 接线：变量名有没有写错、四类是不是各自乘各自的变量、有没有人偷偷把倍率加到卡片基础字号上
//      （那会让地点/教师跟着名称一起变，需求里明确不允许）；
//   3. 1 节卡的兜底规则还在不在（放大后少一行，而不是把字裁断）。

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { loadTs } from "./load-ts.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const fonts = await loadTs(join(root, "src/utils/displayFonts.ts"));

const read = (rel) => readFileSync(join(root, rel), "utf8").replace(/\r\n/g, "\n");

let failed = 0;
const check = (name, ok, detail) => {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  " + JSON.stringify(detail)}`);
  if (!ok) failed++;
};

console.log("=== A. 档位：只有五档，越界一律回标准 ===");
{
  check("五个档位 90/100/110/120/130", JSON.stringify(fonts.FONT_STEPS) === "[90,100,110,120,130]", fonts.FONT_STEPS);
  check("110 原样通过", fonts.normalizeFontStep(110) === 110);
  check("95 不是档位 → 100", fonts.normalizeFontStep(95) === 100);
  check("0 → 100", fonts.normalizeFontStep(0) === 100);
  check("200 → 100", fonts.normalizeFontStep(200) === 100);
  check("110.5 → 100", fonts.normalizeFontStep(110.5) === 100);
  check("字符串 \"110\" 认作 110", fonts.normalizeFontStep("110") === 110);
  check("字符串 \"abc\" → 100", fonts.normalizeFontStep("abc") === 100);
  check("null → 100", fonts.normalizeFontStep(null) === 100);
  check("undefined → 100", fonts.normalizeFontStep(undefined) === 100);
}

console.log("=== B. 存储解析：坏数据不该把界面弄坏 ===");
{
  const empty = fonts.parseDisplayFonts(null);
  check("没有存档 → 四项都是 100", JSON.stringify(empty) === JSON.stringify({ name: 100, location: 100, teacher: 100, period: 100 }), empty);
  check("坏 JSON → 四项都是 100", fonts.parseDisplayFonts("{oops").name === 100, fonts.parseDisplayFonts("{oops"));
  const partial = fonts.parseDisplayFonts(JSON.stringify({ name: 120 }));
  check("只存了 name → name 120、其余 100", partial.name === 120 && partial.location === 100 && partial.teacher === 100 && partial.period === 100, partial);
  const outOfRange = fonts.parseDisplayFonts(JSON.stringify({ location: 300 }));
  check("存档里的越界值 → 100", outOfRange.location === 100, outOfRange);
  const roundTrip = fonts.parseDisplayFonts(fonts.serializeDisplayFonts({ name: 90, location: 130, teacher: 110, period: 120 }));
  check("序列化 → 解析 往返不变", JSON.stringify(roundTrip) === JSON.stringify({ name: 90, location: 130, teacher: 110, period: 120 }), roundTrip);
  check("存储键与主题键分开", fonts.DISPLAY_FONTS_STORAGE_KEY === "course-mngr-display-fonts", fonts.DISPLAY_FONTS_STORAGE_KEY);
}

console.log("=== C. CSS 变量：100% 必须就是 1（没设置过的人画面不变） ===");
{
  const base = fonts.buildFontCssVariables(fonts.DEFAULT_DISPLAY_FONTS);
  check("默认四项都是 1", JSON.stringify(base) === JSON.stringify({ "--fs-course-name": "1", "--fs-course-location": "1", "--fs-course-teacher": "1", "--fs-course-period": "1" }), base);
  const bigger = fonts.buildFontCssVariables({ name: 110, location: 120, teacher: 130, period: 90 });
  check("110% → 1.1", bigger["--fs-course-name"] === "1.1", bigger);
  check("120% → 1.2", bigger["--fs-course-location"] === "1.2", bigger);
  check("130% → 1.3", bigger["--fs-course-teacher"] === "1.3", bigger);
  check("90% → 0.9", bigger["--fs-course-period"] === "0.9", bigger);
}

console.log("=== D. 独立性：只动一项时，其余三项的变量必须还是 1 ===");
{
  for (const key of ["name", "location", "teacher", "period"]) {
    const vars = fonts.buildFontCssVariables({ ...fonts.DEFAULT_DISPLAY_FONTS, [key]: 130 });
    const others = Object.entries(vars).filter(([name]) => name !== fonts.FONT_CSS_VARIABLES[key]);
    check(`只放大 ${key} 时其余三项仍为 1`, others.every(([, value]) => value === "1"), vars);
  }
}

console.log("=== E. fontsEnlarged：决定 1 节卡要不要少一行 ===");
{
  check("全 100 → false", fonts.hasEnlargedFonts(fonts.DEFAULT_DISPLAY_FONTS) === false);
  check("名称 110 → true", fonts.hasEnlargedFonts({ ...fonts.DEFAULT_DISPLAY_FONTS, name: 110 }) === true);
  check("节次 130 → true", fonts.hasEnlargedFonts({ ...fonts.DEFAULT_DISPLAY_FONTS, period: 130 }) === true);
  check("全部缩小到 90 → false（缩小不需要少一行）", fonts.hasEnlargedFonts({ name: 90, location: 90, teacher: 90, period: 90 }) === false);
}

console.log("=== F. 接线：四类文字各自乘各自的变量 ===");
{
  const block = read("src/components/timetable/CourseBlock.vue");
  check("名称折叠态：calc(clamp(9px, 2.5vw, 11px) * var(--fs-course-name, 1))",
    block.includes("font-size: calc(clamp(9px, 2.5vw, 11px) * var(--fs-course-name, 1))"));
  check("名称展开态：calc(clamp(11px, 3.5vw, 14px) * var(--fs-course-name, 1))",
    block.includes("font-size: calc(clamp(11px, 3.5vw, 14px) * var(--fs-course-name, 1))"));
  check("地点：calc(0.9em * var(--fs-course-location, 1))",
    block.includes("font-size: calc(0.9em * var(--fs-course-location, 1))"));
  check("教师单独一条：.course-info.course-teacher 乘 --fs-course-teacher",
    /\.course-info\.course-teacher\s*\{[^}]*font-size:\s*calc\(0\.9em \* var\(--fs-course-teacher, 1\)\)/.test(block));
  check("节次折叠态：calc(9px * var(--fs-course-period, 1))",
    block.includes("font-size: calc(9px * var(--fs-course-period, 1))"));
  check("节次展开态：calc(10px * var(--fs-course-period, 1))",
    block.includes("font-size: calc(10px * var(--fs-course-period, 1))"));
  check("地点图标跟着地点倍率", block.includes("font-size: calc(8px * var(--fs-course-location, 1))"));
  check("教师图标跟着教师倍率", block.includes("font-size: calc(8px * var(--fs-course-teacher, 1))"));
  check("展开态地点图标也乘倍率", block.includes("font-size: calc(10px * var(--fs-course-location, 1))"));
  check("展开态教师图标也乘倍率", block.includes("font-size: calc(10px * var(--fs-course-teacher, 1))"));
}

console.log("=== G. 红线：倍率不能加在卡片基础 font-size 上 ===");
{
  const block = read("src/components/timetable/CourseBlock.vue");
  const baseRule = block.match(/\.course-block \{[^}]*\}/);
  check("能找到 .course-block 基础规则", Boolean(baseRule), baseRule && baseRule[0].slice(0, 120));
  check("基础规则里没有 --fs-course-（否则四类会连在一起）", Boolean(baseRule) && !baseRule[0].includes("--fs-course-"));
  check("基础规则仍是 clamp(9px, 2.5vw, 11px)", Boolean(baseRule) && baseRule[0].includes("font-size: clamp(9px, 2.5vw, 11px);"));
  const css = read("src/styles/variables.css");
  check("variables.css 给了四个 1 的兜底", ["name", "location", "teacher", "period"].every((key) => css.includes(`--fs-course-${key}: 1;`)));
}

console.log("=== H. 1 节卡的兜底：少一行而不是裁字 ===");
{
  const block = read("src/components/timetable/CourseBlock.vue");
  check("卡片带 data-span", block.includes(':data-span="span || 1"'));
  check("单节标记 class：is-single-period", /'is-single-period':\s*isSinglePeriod/.test(block));
  check("放大标记 class：is-text-enlarged", /'is-text-enlarged':\s*fontsEnlarged/.test(block));
  check("兜底把名称压到一行", /\.course-block\.is-single-period\.is-text-enlarged:not\(\.is-expanded\) \.course-name\s*\{[^}]*-webkit-line-clamp:\s*1/.test(block));
  check("兜底在小卡片里隐去节次", /\.course-block\.is-single-period\.is-text-enlarged:not\(\.is-expanded\) \.course-period\s*\{[^}]*display:\s*none/.test(block));
  check("展开态不套兜底（详情可滚动，没有裁字）", block.includes("is-text-enlarged:not(.is-expanded)"));
}

console.log("=== I. 页面接线：入口、路由、预览、持久化 ===");
{
  const settings = read("src/views/SettingsView.vue");
  check("设置页有「课表显示设置」入口", settings.includes("课表显示设置") && settings.includes("router.push('/display')"));
  const router = read("src/router/index.ts");
  check("路由里有 /display", /path:\s*"\/display"/.test(router));
  const view = read("src/views/settings/DisplaySettings.vue");
  check("页面用了五档档位表", view.includes("FONT_STEPS") && view.includes("FONT_STEP_LABELS"));
  check("页面有恢复默认", view.includes("恢复默认") && view.includes("resetAll"));
  check("页面有实时预览组件", view.includes("FontPreview"));
  check("预览默认展开", /previewExpanded = ref\(true\)/.test(view));
  const preview = read("src/components/settings/FontPreview.vue");
  check("预览复用真卡片 CourseBlock", preview.includes('from "@/components/timetable/CourseBlock.vue"') && preview.includes("<CourseBlock"));
  check("预览压掉了卡片给网格算的定位", preview.includes("width: 100% !important") && preview.includes("left: 0 !important"));
  check("预览同时给了折叠/展开两态", preview.includes(':expanded="props.expanded"'));
  const composable = read("src/composables/useDisplayFonts.ts");
  check("composable 用独立存储键", composable.includes("DISPLAY_FONTS_STORAGE_KEY"));
  check("composable 启动即同步变量", composable.includes("syncRootCssVariables(displayFonts.value)"));
  check("composable 深度 watch 存盘", /watch\(\s*displayFonts/.test(composable) && composable.includes("{ deep: true }"));
}

console.log(failed === 0 ? "\nALL PASSED" : `\n${failed} CHECK(S) FAILED`);
process.exit(failed === 0 ? 0 : 1);
