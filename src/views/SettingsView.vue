<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { ArrowLeft, ChevronRight, Menu, Palette, Type } from "@lucide/vue";
import GridSettings from "./settings/GridSettings.vue";
import UpdateSettings from "./settings/UpdateSettings.vue";
import SideBar from "@/components/layout/SideBar.vue";
import FeatureCoach from "@/components/coach/FeatureCoach.vue";
import { presetList, useTheme } from "@/composables/useTheme";
import { useDisplayFonts } from "@/composables/useDisplayFonts";
import { isSettingsCoachTarget } from "@/utils/featureCoach";
import { useFeatureCoach } from "@/composables/useFeatureCoach";

const SIDEBAR_WIDTH = 280;
const router = useRouter();
const { currentPresetId } = useTheme();
const { summary: fontSummary } = useDisplayFonts();
const {
  coachStep,
  coachPhase,
  coachIsLast,
  startManualCoachFromSettings,
  dismissCoach,
  advanceCoach
} = useFeatureCoach();

const sidebarVisible = ref(false);
const sidebarOffset = ref(0);

const setSidebar = (open: boolean) => {
  sidebarVisible.value = open;
  sidebarOffset.value = open ? SIDEBAR_WIDTH : 0;
};

const goBack = () => {
  router.push("/");
};

const handleSidebarAction = (action: string) => {
  if (action === "coach") startManualCoachFromSettings();
  setSidebar(false);
};

onMounted(() => {
  if (isSettingsCoachTarget(coachStep.value?.target)) coachPhase.value = "spotlight";
});
</script>

<template>
  <div class="settings-view">
    <FeatureCoach
      :step="coachStep"
      :phase="coachPhase"
      :is-last="coachIsLast"
      @next="advanceCoach(true)"
      @skip="dismissCoach(true)"
      @close="dismissCoach(true)"
    />

    <SideBar
      :visible="sidebarVisible"
      :offset="sidebarOffset"
      :width="SIDEBAR_WIDTH"
      @close="setSidebar(false)"
      @action="handleSidebarAction"
    />

    <div class="settings-header">
      <ArrowLeft :size="20" @click="goBack" class="back-btn" />
      <span class="title">设置</span>
      <button type="button" class="menu-btn" aria-label="菜单" @click="setSidebar(!sidebarVisible)">
        <Menu :size="20" />
      </button>
    </div>

    <div class="content">
      <!-- 样式调整以前在侧栏里，现在归到设置下面，和别的设置放在一起找 -->
      <div class="entry-card" data-coach="appearance" @click="router.push('/style')">
        <Palette :size="20" stroke-width="1.5" class="entry-icon" />
        <div class="entry-text">
          <div class="entry-title">外观样式</div>
          <div class="entry-sub">主题、背景图片、圆角</div>
        </div>
        <div class="entry-value">
          {{ presetList.find(p => p.id === currentPresetId)?.name || '自定义' }}
        </div>
        <ChevronRight :size="18" class="entry-arrow" />
      </div>

      <!-- 字号单独一页：四类文字各自一档，和配色是两件事 -->
      <div class="entry-card" @click="router.push('/display')">
        <Type :size="20" stroke-width="1.5" class="entry-icon" />
        <div class="entry-text">
          <div class="entry-title">课表显示设置</div>
          <div class="entry-sub">课程名称、地点、教师、节次的文字大小</div>
        </div>
        <div class="entry-value">{{ fontSummary }}</div>
        <ChevronRight :size="18" class="entry-arrow" />
      </div>

      <GridSettings />
      <UpdateSettings />
    </div>
  </div>
</template>

<style scoped>
.settings-view {
  min-height: 100vh;
  background: var(--theme-bg-color);
}

.settings-header {
  display: flex;
  align-items: center;
  padding: 16px;
  padding-top: calc(16px + var(--safe-top));
  padding-left: calc(16px + var(--safe-left));
  padding-right: calc(16px + var(--safe-right));
  background: var(--theme-header-bg);
  border-bottom: 1px solid var(--theme-grid-line-color);
}

.back-btn {
  cursor: pointer;
  color: var(--theme-header-text);
  margin-right: 12px;
}

.title {
  font-size: 18px;
  font-weight: 600;
  color: var(--theme-header-text);
  flex: 1;
}

.menu-btn {
  margin-left: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: none;
  border-radius: 8px;
  color: var(--theme-header-text);
  background: transparent;
  cursor: pointer;
}

/* The sections inside bring their own side padding; this only keeps them out of the cutout and
   the last one above the navigation bar. */
.content {
  padding: 0 var(--safe-right) calc(24px + var(--safe-bottom)) var(--safe-left);
}

/* Same card look as the sections in GridSettings, so the row reads as one more setting. The 12px
   above it plus GridSettings' own 12px of top padding give the gap between the two. */
.entry-card {
  margin: 12px 16px 0;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  background: color-mix(in srgb, var(--theme-grid-line-color) 15%, transparent);
  border: 1px solid color-mix(in srgb, var(--theme-grid-line-color) 30%, transparent);
  border-radius: var(--theme-card-border-radius);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  transition:
    transform var(--dur-base) var(--ease-spring),
    background-color var(--dur-fast) ease-out;
}

/* A wide row sinks less than a button: 0.96 of a full-width card is a visible lurch. */
.entry-card:active {
  background: color-mix(in srgb, var(--theme-header-bg) 5%, transparent);
  transform: scale(0.98);
  transition-duration: 90ms, var(--dur-fast);
  transition-timing-function: ease-out;
}

.entry-icon {
  flex-shrink: 0;
  color: var(--theme-body-text);
  opacity: 0.7;
}

.entry-text {
  flex: 1;
  min-width: 0;
}

.entry-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--theme-body-text);
}

.entry-sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--theme-body-text);
  opacity: 0.5;
}

.entry-value {
  font-size: 13px;
  color: var(--theme-body-text);
  opacity: 0.5;
}

.entry-arrow {
  color: var(--theme-body-text);
  opacity: 0.25;
}
</style>
