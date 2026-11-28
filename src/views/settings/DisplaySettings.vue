<script setup lang="ts">
/// 课表显示设置：四类文字（名称 / 地点 / 教师 / 节次）各自一档字号，互不影响。
///
/// 为什么做成独立一页而不是塞进「界面美化」：字号是「看得见 / 看不清」的需求，和配色不是一件事；
/// 入口沿用同样的卡片样式（设置 → 课表显示设置），页面壳子也和 StyleSettings 一致。
import { ref } from "vue";
import { useRouter } from "vue-router";
import { ArrowLeft } from "@lucide/vue";

import FontPreview from "@/components/settings/FontPreview.vue";
import { useDisplayFonts } from "@/composables/useDisplayFonts";
import {
  DEFAULT_DISPLAY_FONTS,
  FONT_KEYS,
  FONT_LABELS,
  FONT_STEPS,
  FONT_STEP_LABELS
} from "@/utils/displayFonts";

const router = useRouter();
const { displayFonts, setFont, resetAll } = useDisplayFonts();

/// 预览默认展开：教师行只在展开态存在，展开才看得全四类文字。折叠留个开关对照。
const previewExpanded = ref(true);

/// 和 StyleSettings 一样：没有上一页时回设置首页，而不是把用户丢出应用。
const goBack = () => {
  if (window.history.state?.back) {
    router.back();
  } else {
    router.push("/settings");
  }
};

const isDefault = () => FONT_KEYS.every((key) => displayFonts.value[key] === DEFAULT_DISPLAY_FONTS[key]);
</script>

<template>
  <div class="display-settings">
    <div class="settings-header">
      <div class="header-left">
        <div class="back-btn" @click="goBack">
          <ArrowLeft :size="20" />
        </div>
        <span class="title">课表显示设置</span>
      </div>
      <button type="button" class="reset-btn" :disabled="isDefault()" @click="resetAll">恢复默认</button>
    </div>

    <div class="content">
      <!-- 预览固定在顶部：往下改项目时也能一直看到效果 -->
      <div class="preview-card">
        <div class="preview-head">
          <span class="preview-title">实时预览</span>
          <div class="preview-toggle">
            <button
              type="button"
              class="toggle-btn"
              :class="{ 'is-active': !previewExpanded }"
              @click="previewExpanded = false"
            >
              折叠
            </button>
            <button
              type="button"
              class="toggle-btn"
              :class="{ 'is-active': previewExpanded }"
              @click="previewExpanded = true"
            >
              展开
            </button>
          </div>
        </div>
        <FontPreview :expanded="previewExpanded" />
      </div>

      <div class="section-title">文字大小</div>
      <div class="section">
        <div v-for="(key, index) in FONT_KEYS" :key="key" class="font-row" :class="{ 'has-divider': index > 0 }">
          <div class="font-row-head">
            <span class="label">{{ FONT_LABELS[key] }}</span>
            <span class="value">{{ displayFonts[key] }}%</span>
          </div>
          <div class="steps">
            <button
              v-for="step in FONT_STEPS"
              :key="step"
              type="button"
              class="step"
              :class="{ 'is-active': displayFonts[key] === step }"
              @click="setFont(key, step)"
            >
              {{ FONT_STEP_LABELS[step] }}
            </button>
          </div>
          <div v-if="key === 'teacher'" class="row-hint">任课教师只在长按卡片展开（详情）时显示。</div>
        </div>
      </div>

      <div class="tips">
        四类文字各自独立：调其中一项，其余三项的画面不会变。设置即时生效，关掉应用再打开也保留。
        字号放大后卡片不会改变尺寸，放不下的长文本按原有规则换行或省略；只占一节的卡片会少显示一行
        （名称压成一行、暂不显示节次），避免把字裁断。
      </div>
    </div>
  </div>
</template>

<style scoped>
.display-settings {
  min-height: 100vh;
  background: var(--theme-bg-color);
  color: var(--theme-body-text);
  padding-bottom: calc(40px + var(--safe-bottom));
}

.settings-header {
  position: sticky;
  top: 0;
  z-index: 10;
  background: var(--theme-bg-color);
  padding: 16px;
  padding-top: calc(16px + var(--safe-top));
  padding-left: calc(16px + var(--safe-left));
  padding-right: calc(16px + var(--safe-right));
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid color-mix(in srgb, var(--theme-grid-line-color) 40%, transparent);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.back-btn {
  padding: 4px;
  cursor: pointer;
  opacity: 0.7;
}

.title {
  font-size: 17px;
  font-weight: 600;
}

.reset-btn {
  border: none;
  background: color-mix(in srgb, var(--theme-grid-line-color) 22%, transparent);
  color: var(--theme-body-text);
  font-size: 13px;
  padding: 6px 12px;
  border-radius: 999px;
  cursor: pointer;
  transition: opacity var(--dur-fast, 150ms) ease-out;
}

.reset-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.content {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.preview-card {
  position: sticky;
  top: calc(var(--safe-top) + 64px);
  z-index: 5;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  border-radius: var(--theme-card-border-radius);
  /* 不用 backdrop-filter：variables.css 里写着它在中端 Android WebView 上是逐帧重绘的大头，
     而这块预览要在用户连按档位时一直重绘。用不透明底色换稳定。 */
  background: var(--theme-bg-color);
  border: 1px solid color-mix(in srgb, var(--theme-grid-line-color) 45%, transparent);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.06);
}

.preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.preview-title {
  font-size: 13px;
  font-weight: 600;
  opacity: 0.8;
}

.preview-toggle {
  display: flex;
  gap: 4px;
  padding: 2px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--theme-grid-line-color) 22%, transparent);
}

.toggle-btn {
  border: none;
  background: transparent;
  color: var(--theme-body-text);
  font-size: 12px;
  padding: 3px 10px;
  border-radius: 999px;
  cursor: pointer;
  opacity: 0.6;
}

.toggle-btn.is-active {
  background: var(--theme-bg-color);
  opacity: 1;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  opacity: 0.6;
  padding-left: 2px;
}

.section {
  background: color-mix(in srgb, var(--theme-grid-line-color) 15%, transparent);
  border: 1px solid color-mix(in srgb, var(--theme-grid-line-color) 30%, transparent);
  border-radius: var(--theme-card-border-radius);
  overflow: hidden;
}

.font-row {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.font-row.has-divider {
  border-top: 1px solid color-mix(in srgb, var(--theme-grid-line-color) 30%, transparent);
}

.font-row-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.label {
  font-size: 14px;
  font-weight: 500;
}

.value {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  opacity: 0.55;
}

.steps {
  display: flex;
  gap: 6px;
}

.step {
  flex: 1;
  border: 1px solid color-mix(in srgb, var(--theme-grid-line-color) 55%, transparent);
  background: transparent;
  color: var(--theme-body-text);
  font-size: 12px;
  padding: 8px 0;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color var(--dur-fast, 150ms) ease-out, border-color var(--dur-fast, 150ms) ease-out;
}

.step.is-active {
  background: var(--theme-accent);
  border-color: var(--theme-accent);
  color: var(--theme-on-accent);
  font-weight: 600;
}

.row-hint {
  font-size: 11px;
  line-height: 1.4;
  opacity: 0.45;
}

.tips {
  font-size: 12px;
  line-height: 1.6;
  opacity: 0.5;
  padding: 2px 2px 0;
}
</style>
