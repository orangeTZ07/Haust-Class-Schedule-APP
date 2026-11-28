<script setup lang="ts">
/// 字号设置页里的实时预览。
///
/// 不另画一张「长得像」的卡片：直接渲染真正的 CourseBlock，喂一份演示课程。这样预览用的是
/// 课表卡片同一份 CSS（同一批 font-size: calc(… * var(--fs-course-*))），改设置时两边在
/// 同一次绘制里一起变，也不会有「预览好看、课表不对」的漂移。
///
/// 演示数据故意把四类文字都填上：名称「高等数学」、地点「教学楼 A101」、教师「张老师」、
/// 节次「1-2节」。教师行只在展开态存在（和真机一致），所以展开时四行都看得见。
import { computed } from "vue";

import CourseBlock from "@/components/timetable/CourseBlock.vue";
import type { Course, CourseSchedule } from "@/types/course";

const props = withDefaults(defineProps<{ expanded?: boolean }>(), { expanded: true });

/// 两节课的示例：折叠态看名称/地点/节次，展开态再带上教师并可以向下滚动看全文。
const demoCourse: Course = {
  id: -1,
  name: "高等数学",
  teacher: "张老师",
  location: "教学楼 A101",
  color: "var(--theme-accent)"
};

const demoSchedule = computed<CourseSchedule>(() => ({
  id: -1,
  courseId: -1,
  dayOfWeek: 2,
  startPeriod: 1,
  endPeriod: 2,
  startWeek: 1,
  endWeek: 20,
  weekType: "all",
  scope: "semester",
  location: demoCourse.location,
  teacher: demoCourse.teacher
}));

/// 只占一节的示例：用来展示「放大字号后少一行」的兜底（名称压到一行、暂不显示节次）。
const singleCourse: Course = {
  id: -2,
  name: "大学物理",
  teacher: "李老师",
  location: "理科楼 305",
  color: "var(--theme-accent)"
};

const singleSchedule: CourseSchedule = {
  id: -2,
  courseId: -2,
  dayOfWeek: 4,
  startPeriod: 9,
  endPeriod: 9,
  startWeek: 1,
  endWeek: 20,
  weekType: "all",
  scope: "semester",
  location: singleCourse.location,
  teacher: singleCourse.teacher
};
</script>

<template>
  <div class="font-preview">
    <div class="preview-row">
      <div class="preview-cell" :class="{ 'is-expanded-cell': props.expanded }">
        <!-- 定位由这里接管：卡片自己的 left/width 是给 7 列网格算的（width:260%、left:-80%），
             直接放进预览会跑到屏幕外，所以用 !important 压掉它那几条内联样式。 -->
        <CourseBlock
          :course="demoCourse"
          :schedule="demoSchedule"
          :span="2"
          :allow-drag="false"
          :allow-expand="false"
          :expanded="props.expanded"
          :show-conflict-tag="false"
        />
      </div>
      <div class="preview-cell is-single">
        <CourseBlock
          :course="singleCourse"
          :schedule="singleSchedule"
          :span="1"
          :allow-drag="false"
          :allow-expand="false"
          :expanded="false"
          :show-conflict-tag="false"
        />
      </div>
    </div>
    <div class="preview-hint">
      左：两节连排（{{ props.expanded ? "展开态，含教师" : "折叠态" }}） · 右：单节卡片（放大字号后会自动少一行）
    </div>
  </div>
</template>

<style scoped>
.font-preview {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.preview-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.preview-cell {
  position: relative;
  width: 150px;
  /* 与网格同一个来源：--row-height 就是课表里一节的高度 */
  height: calc(var(--row-height, 50px) * 2);
  border-radius: var(--theme-card-border-radius);
  background: color-mix(in srgb, var(--theme-grid-line-color) 18%, transparent);
}

/* 展开态是详情：内容比两行高，给足空间，超出的部分在卡片里向下滑（真机的展开卡也是可滚动的）。 */
.preview-cell.is-expanded-cell {
  height: 172px;
}

.preview-cell.is-single {
  width: 96px;
  height: var(--row-height, 50px);
}

.preview-cell :deep(.course-block) {
  left: 0 !important;
  top: 0 !important;
  width: 100% !important;
  height: 100% !important;
  /* 预览里不需要入场弹跳，也不该抢占层级 */
  animation: none !important;
  z-index: 1 !important;
}

.preview-hint {
  font-size: 11px;
  line-height: 1.4;
  color: var(--theme-body-text);
  opacity: 0.5;
}
</style>
