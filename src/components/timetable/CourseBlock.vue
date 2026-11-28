<script setup lang="ts">
import { computed, ref } from "vue";
import type { Course, CourseSchedule } from "@/types/course";
import { useTheme } from "@/composables/useTheme";
import { useCourses } from "@/composables/useCourses";
import { useDisplayFonts } from "@/composables/useDisplayFonts";

interface FloatingFrame {
  left: number;
  top: number;
  width: number;
  height: number;
  boundaryLeft?: number;
  boundaryTop?: number;
  boundaryWidth: number;
  boundaryHeight: number;
}

const { themeConfig } = useTheme();
const { periodConfig } = useCourses();
/// 字号档位（设置 → 课表显示设置）：四类文字各自一格，卡片里每个选择器各自乘自己的变量。
const { fontsEnlarged } = useDisplayFonts();

const props = withDefaults(defineProps<{
  course: Course;
  schedule: CourseSchedule;
  span?: number;
  isDragging?: boolean;
  dragOffset?: { x: number; y: number };
  conflictCount?: number;
  conflictIndex?: number;
  floatingFrame?: FloatingFrame;
  allowDrag?: boolean;
  allowExpand?: boolean;
  expanded?: boolean;
  showConflictTag?: boolean;
  /// Number of 午休 / 晚饭 dividers strictly inside this block's span. They occupy vertical
  /// space between the rows, so a block spanning one would otherwise end short of the next
  /// row's top edge.
  dividers?: number;
  /// Playing the delete animation: shrink away and ignore input until the row is gone.
  deleting?: boolean;
  /// The class is already over (its end time is in the past). Distinct from `schedule.isCancelled`,
  /// which means the class was called off: a cancelled class never happens, a past one did.
  /// They get different styling so the two are not confused at a glance.
  isPast?: boolean;
}>(), {
  allowDrag: true,
  allowExpand: true,
  showConflictTag: true,
  dividers: 0,
  deleting: false,
  isPast: false
});

const emit = defineEmits<{
  (e: "drag-start", event: PointerEvent): void;
  (e: "activate", event: MouseEvent): void;
  (e: "toggle-expand"): void;
}>();

const blockRef = ref<HTMLElement | null>(null);
const pointerDown = ref<{ x: number; y: number } | null>(null);
const suppressNextClick = ref(false);

const toggleExpand = (e: MouseEvent) => {
  e.stopPropagation();
  if (suppressNextClick.value) {
    suppressNextClick.value = false;
    return;
  }
  if (props.allowExpand === false) {
    emit("activate", e);
    return;
  }
  if (props.isDragging) return;
  emit("toggle-expand");
};

const handlePointerDown = (event: PointerEvent) => {
  if (event.button !== 0) return;
  // A swipe may suppress the synthetic click entirely. A new press starts a fresh tap.
  suppressNextClick.value = false;
  if (props.allowDrag === false) return;
  pointerDown.value = { x: event.clientX, y: event.clientY };
  if (!props.expanded) emit("drag-start", event);
};

const handlePointerUp = (event: PointerEvent) => {
  if (!pointerDown.value) return;
  const dx = event.clientX - pointerDown.value.x;
  const dy = event.clientY - pointerDown.value.y;
  if (Math.hypot(dx, dy) > 6) {
    suppressNextClick.value = true;
  }
  pointerDown.value = null;
};

const style = computed(() => {
  const isFloating = !!props.floatingFrame;
  const baseHeight = props.floatingFrame?.height ?? (props.span || 1) * 50 - 4;
  const hasConflict = (props.conflictCount || 0) > 1;
  const conflictIndex = props.conflictIndex || 0;
  // 两节叠在同一格时并排，各占一半，课名才不会被盖成一节。
  // 被拖的那张保持原宽：left 一变，卡片就离开手指按下的位置。
  const pairConflict = hasConflict && props.conflictCount === 2 && !props.isDragging && !props.floatingFrame;
  const courseColor = props.course.color || 'var(--theme-card-border-color)';
  const normalLeft = props.floatingFrame
    ? `${props.floatingFrame.left}px`
    : pairConflict
      ? (conflictIndex === 0 ? '1px' : 'calc(50% - 1px)')
      : '2px';
  const normalWidth = props.floatingFrame
    ? `${props.floatingFrame.width}px`
    : pairConflict ? 'calc(50% - 1px)' : 'calc(100% - 4px)';
  const normalShadow = hasConflict
    ? '0 4px 14px rgba(238, 10, 36, 0.16)'
    : themeConfig.value.flatStyle ? 'none' : '0 2px 4px rgba(0, 0, 0, 0.02)';
  const normalBackground = hasConflict
    ? 'color-mix(in srgb, rgba(238, 10, 36, 0.22) calc(var(--theme-card-opacity) * 100%), rgba(128, 128, 128, 0.72))'
    : themeConfig.value.mode === 'dark'
      ? 'color-mix(in srgb, var(--theme-bg-color) 74%, transparent)'
      : 'color-mix(in srgb, var(--theme-bg-color) 78%, transparent)';
  const normalBorderColor = hasConflict
    ? 'color-mix(in srgb, #ee0a24 65%, var(--theme-card-border-color))'
    : `color-mix(in srgb, ${courseColor} 58%, var(--theme-card-border-color))`;
  // 写进内联样式：悬停、按下、点开放大都改不掉。冲突课不过滤，红框在摊开之后还要认得出来。
  const mutedFilter = props.isPast && !hasConflict ? 'grayscale(1)' : undefined;
  
  if (props.expanded) {
    const expandedHeight = Math.max(baseHeight * 1.5, 140);
    if (isFloating && props.floatingFrame) {
      const expandedWidth = Math.max(props.floatingFrame.width * 2.2, 220);
      const boundaryLeft = props.floatingFrame.boundaryLeft ?? 0;
      const boundaryTop = props.floatingFrame.boundaryTop ?? 0;
      const minLeft = boundaryLeft + 6;
      const maxLeft = boundaryLeft + props.floatingFrame.boundaryWidth - expandedWidth - 6;
      const minTop = boundaryTop + 6;
      const maxTop = boundaryTop + props.floatingFrame.boundaryHeight - expandedHeight - 6;
      const centeredLeft = props.floatingFrame.left - (expandedWidth - props.floatingFrame.width) / 2;
      const centeredTop = props.floatingFrame.top - (expandedHeight - props.floatingFrame.height) / 2;

      return {
        height: `${expandedHeight}px`,
        width: `${expandedWidth}px`,
        left: `${Math.min(Math.max(centeredLeft, minLeft), Math.max(minLeft, maxLeft))}px`,
        top: `${Math.min(Math.max(centeredTop, minTop), Math.max(minTop, maxTop))}px`,
        zIndex: 240,
        transform: 'translate(0, 0)',
        backdropFilter: themeConfig.value.flatStyle ? 'none' : 'blur(16px)',
        webkitBackdropFilter: themeConfig.value.flatStyle ? 'none' : 'blur(16px)',
        boxShadow: '0 12px 48px rgba(0, 0, 0, 0.3)',
        borderColor: normalBorderColor,
        backgroundColor: themeConfig.value.mode === 'dark'
          ? 'color-mix(in srgb, var(--theme-bg-color) 85%, #ffffff 15%)'
          : 'color-mix(in srgb, var(--theme-bg-color) 85%, #000000 10%)',
        filter: mutedFilter,
      };
    }

    const totalPeriods = periodConfig.value.morningPeriods +
      periodConfig.value.afternoonPeriods +
      (periodConfig.value.eveningPeriods || 0);

    // 动态计算左右位移
    let leftOffset = '-80%';
    if (props.schedule.dayOfWeek <= 2) leftOffset = '-5%';
    if (props.schedule.dayOfWeek >= 6) leftOffset = '-150%';

    // 动态计算上下位移，防止越界
    let topOffset = -(expandedHeight - baseHeight) / 2;
    
    // 如果是第一、二节课，防止被 TopBar 遮挡
    if (props.schedule.startPeriod <= 2) {
      topOffset = 2; // 贴近顶部但不超出
    } 
    // 如果是最后两节课，防止超出底部
    else if (props.schedule.endPeriod >= totalPeriods - 1) {
      topOffset = -(expandedHeight - baseHeight) - 2;
    }

    return {
      height: `${expandedHeight}px`,
      width: '260%',
      left: leftOffset,
      top: `${topOffset}px`,
      zIndex: 100,
      backdropFilter: themeConfig.value.flatStyle ? 'none' : 'blur(16px)',
      webkitBackdropFilter: themeConfig.value.flatStyle ? 'none' : 'blur(16px)',
      boxShadow: '0 12px 48px rgba(0, 0, 0, 0.3)',
      borderColor: normalBorderColor,
      backgroundColor: themeConfig.value.mode === 'dark' 
        ? 'color-mix(in srgb, var(--theme-bg-color) 85%, #ffffff 15%)'
        : 'color-mix(in srgb, var(--theme-bg-color) 85%, #000000 10%)',
      filter: mutedFilter,
    };
  }

  return {
    // Derived from the shared --row-height variable rather than the bare 50px literal it
    // used to be. `.period-row` is `min-height: var(--row-height)`, i.e. a minimum it can
    // grow past, so two independent literals drifted apart and the blocks stopped lining
    // up with the grid (the reported "边框错位"). Floating/orbit cards keep the measured
    // pixel height, which is what their motion math needs.
    height: props.floatingFrame
      ? `${baseHeight}px`
      : `calc(var(--row-height, 50px) * ${props.span || 1} + ${props.dividers || 0} * var(--divider-height, 29px) - 4px)`,
    width: normalWidth,
    left: normalLeft,
    top: props.floatingFrame ? `${props.floatingFrame.top}px` : '2px',
    zIndex: props.isDragging ? 200 : hasConflict ? 2 + conflictIndex : 1,
    transform: props.isDragging
      ? `translate(${props.dragOffset?.x || 0}px, ${props.dragOffset?.y || 0}px)`
      : 'translate(0, 0)',
    backdropFilter: themeConfig.value.flatStyle ? 'none' : 'blur(4px)',
    webkitBackdropFilter: themeConfig.value.flatStyle ? 'none' : 'blur(4px)',
    boxShadow: normalShadow,
    borderColor: normalBorderColor,
    backgroundColor: normalBackground,
    filter: mutedFilter,
  };
});

const periodText = computed(() => {
  if (props.schedule.startPeriod === props.schedule.endPeriod) {
    return `${props.schedule.startPeriod}节`;
  }
  return `${props.schedule.startPeriod}-${props.schedule.endPeriod}节`;
});

/// 这一格显示的地点：**课段自己的优先**。
///
/// 同一门课换教室是常态（实测：数据库原理 11 条活动散在 10 个教室），教室只挂在课程上时，
/// 所有课段只能共用一个 —— 那正是"周五显示成周三的教室"的来源。课段没有自己的地点
/// （老数据、手填课、覆盖层）时才回落到课程的地点。
const locationText = computed(() => props.schedule.location || props.course.location || "");

/// 教师和教室同理：教务导入时每一条活动各带各的老师（实测：数据库原理 6 位、前端开发技术 3 位），
/// 课程级那一位是投票选出来的。长按展开时把这一格真正的老师显示出来，否则用户只能在编辑框里猜。
const teacherText = computed(() => props.schedule.teacher || props.course.teacher || "");

/// 只占一节课的卡片内容高度只有 34px（50px 行高 − 4px 缝 − 12px 内边距），放大字号后
/// 放不下「名称两行 + 地点 + 节次」三行，只能裁字。宁可少一行：见样式里的 .is-text-enlarged。
const isSinglePeriod = computed(() => (props.span || 1) === 1);
</script>

<template>
  <div 
    ref="blockRef"
    class="course-block" 
    :data-schedule-id="schedule.id"
    :data-span="span || 1"
    data-coach-course="true"
    :class="{
      'is-expanded': expanded,
      'is-dragging': isDragging,
      'is-single-period': isSinglePeriod,
      'is-text-enlarged': fontsEnlarged,
      'is-conflicting': (conflictCount || 0) > 1,
      'is-conflict-pair': (conflictCount || 0) === 2 && !isDragging && !floatingFrame,
      'is-conflict-rear': (conflictCount || 0) === 2 && (conflictIndex || 0) === 0 && !isDragging && !floatingFrame,
      'is-deleting': deleting,
      'is-past': isPast
    }"
    :style="style"
    @pointerdown="handlePointerDown"
    @pointerup="handlePointerUp"
    @pointercancel="pointerDown = null"
    @click="toggleExpand"
  >
    <div class="course-accent" :style="{ backgroundColor: course.color }"></div>
    <div class="course-name">{{ course.name }}</div>
    <div class="course-info" v-if="locationText">
      <span class="loc-icon" v-if="!themeConfig.hideIcons">📍</span>
      <span class="loc-text">{{ locationText }}</span>
    </div>
    <div class="course-info course-teacher" v-if="expanded && teacherText">
      <span class="loc-icon" v-if="!themeConfig.hideIcons">👤</span>
      <span class="loc-text">{{ teacherText }}</span>
    </div>
    <div v-if="(conflictCount || 0) > 1" class="conflict-count-badge">
      {{ conflictCount }}
    </div>
    <van-tag
      v-if="showConflictTag !== false && (conflictCount || 0) > 2"
      class="conflict-tag"
      type="warning"
      size="medium"
      round
    >
      冲突 {{ conflictCount }}
    </van-tag>
    <div class="course-period">{{ periodText }}</div>
  </div>
</template>

<style scoped>
.course-block {
  position: absolute;
  border: var(--theme-card-border-width) solid color-mix(in srgb, var(--theme-card-border-color) 40%, transparent);
  border-radius: var(--theme-card-border-radius);
  padding: 6px 7px 6px 9px;
  /* 这是地点/教师行 0.9em 的基准，**不要**在这里乘字号倍率：那会把四类文字绑在一起，
     而设置页里它们是四个独立的档位。倍率各自写在 .course-name / .course-info / .course-period 上。 */
  font-size: clamp(9px, 2.5vw, 11px); /* 响应式基础字号 */
  line-height: 1.3;
  overflow: hidden;
  cursor: pointer;
  /* pan-y, not none: blocks cover nearly the whole timetable, so `none` meant a
     single-finger swipe that started on a course could not scroll the page at all.
     Vertical panning now always belongs to the browser; long-press still starts a
     drag (see armLongPressDrag in WeekGrid.vue). */
  touch-action: pan-y;
  user-select: none;
  /* Spelled out instead of `all`: `all` also animated box-shadow and the backdrop blur, which is
     repaint work on every frame. The sizes and offsets stay because the expanded card grows in
     place. transform is the one that matters for a drag: when it is let go of, the block springs
     back to its slot (a successful drop mounts a new block, see the land animation below). The
     z-index swap waits for that spring to finish so the block does not slip under its neighbours
     halfway home. */
  transition:
    transform var(--dur-slow) var(--ease-spring),
    scale var(--dur-base) var(--ease-spring),
    opacity var(--dur-fast) ease-out,
    left var(--dur-base) var(--ease-smooth),
    top var(--dur-base) var(--ease-smooth),
    width var(--dur-base) var(--ease-smooth),
    height var(--dur-base) var(--ease-smooth),
    border-color var(--dur-fast) ease-out,
    background-color var(--dur-fast) ease-out,
    z-index 0s var(--dur-slow);
  display: flex;
  flex-direction: column;
}

/* Lands with a small pop whenever a block appears: dropped onto a new slot, added, or the first
   paint. Two animations because the spring overshoots, and an opacity that overshoots would flicker.
   WeekGrid zeroes --block-pop-dur while a whole week is sliding in. The orbit cards run their own
   animation from the parent, so they are left out. */
.course-block:not(.orbit-card) {
  animation:
    block-land var(--block-pop-dur, var(--dur-slow)) var(--ease-spring) backwards,
    block-fade var(--block-pop-dur, var(--dur-fast)) ease-out backwards;
}

@keyframes block-land {
  from { scale: 0.88; }
}

@keyframes block-fade {
  from { opacity: 0; }
}

.course-accent {
  position: absolute;
  top: 6px;
  bottom: 6px;
  left: 4px;
  width: 3px;
  border-radius: 999px;
  opacity: 0.72;}

.course-block.is-conflicting:not(.is-conflict-pair) {
  padding-right: 20px;
}

/* 半格宽放不下一整行课名，改成逐字往下排，地点和节次让给课名。角标只留在前面那张。 */
.course-block.is-conflict-pair {
  padding: 4px 2px 4px 6px;
}

.course-block.is-conflict-pair .course-name {
  -webkit-line-clamp: 8;
  padding-right: 0;
  margin-bottom: 0;
}

.course-block.is-conflict-pair .course-info,
.course-block.is-conflict-pair .course-period,
.course-block.is-conflict-pair.is-conflict-rear .conflict-count-badge {
  display: none;
}

.course-block.is-conflicting .course-accent {
  background: #ee0a24 !important;
  opacity: 0.85;
}

/* Picked up: slightly larger, with a deeper shadow. The scale uses the standalone `scale` property
   because the drag offset lives in the inline `transform`, which this rule cannot compose with.
   Only `scale` is given a transition: the transform follows the finger and must never lag. */
.course-block.is-dragging {
  cursor: grabbing;
  scale: 1.05;
  animation: none;
  transition: scale var(--dur-fast) var(--ease-spring);
  border-color: var(--theme-card-border-color);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.18) !important;
}

.course-block:hover {
  z-index: 5 !important;
  border-color: color-mix(in srgb, var(--theme-card-border-color) 80%, transparent);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08) !important;
}

/* Opening the card is the springy direction (the base rule above is the way back). */
.course-block.is-expanded {
  overflow-y: auto;
  overscroll-behavior-y: contain;
  padding: 12px;
  border-color: var(--theme-card-border-color);
  scrollbar-width: thin;
  transition:
    transform var(--dur-slow) var(--ease-spring),
    left var(--dur-slow) var(--ease-spring),
    top var(--dur-slow) var(--ease-spring),
    width var(--dur-slow) var(--ease-spring),
    height var(--dur-slow) var(--ease-spring),
    opacity var(--dur-fast) ease-out,
    border-color var(--dur-fast) ease-out,
    background-color var(--dur-fast) ease-out;
}

/* Shrink away over the same 240ms WeekGrid waits before it drops the row (--dur-base), so the block
   leaves visibly instead of vanishing between frames. !important is required because the drag
   offset is written into the element's inline transform, which otherwise wins over this rule.
   Declared after .is-dragging: the block still carries that class while it shrinks, and with equal
   specificity the later rule decides the transition -- before, the dragging rule's `transition: none`
   won and the shrink never played. */
.course-block.is-deleting {
  transform: scale(0.5) !important;
  scale: 1;
  opacity: 0;
  transition:
    transform var(--dur-base) var(--ease-exit),
    scale var(--dur-base) var(--ease-exit),
    opacity var(--dur-base) var(--ease-exit);
  pointer-events: none;
  z-index: 300;
}

/* Keep each row at its full height so excess content scrolls instead of being clipped. */
.course-block.is-expanded > * {
  flex-shrink: 0;
}

.course-name {
  font-weight: 700;
  /* 名称自己一个档位（--fs-course-name）。不能写 inherit：inherit 等于把名称绑到卡片基础
     字号上，而地点/教师行是 0.9em 挂在同一个基础字号下的，四类文字就再也分不开了。 */
  font-size: calc(clamp(9px, 2.5vw, 11px) * var(--fs-course-name, 1));
  color: var(--theme-body-text);
  margin-bottom: 3px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  white-space: normal;
  transition: all 0.2s ease;
}

.course-block.is-conflicting .course-name {
  padding-right: 4px;
}

.is-expanded .course-name {
  -webkit-line-clamp: unset;
  /* 展开态的尺寸是另一组 clamp，倍率要再乘一次，否则「折叠时生效、点开详情后字号不跟着变」。 */
  font-size: calc(clamp(11px, 3.5vw, 14px) * var(--fs-course-name, 1));
  margin-bottom: 8px;
  line-height: 1.4;
}

.course-info {
  /* 地点行一个档位（--fs-course-location）。0.9em 的基准是上面的卡片字号，不受名称倍率影响。 */
  font-size: calc(0.9em * var(--fs-course-location, 1));
  color: var(--theme-body-text);
  opacity: 0.8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: flex;
  align-items: center;
  gap: 4px;
}

/* 教师行原本没有自己的规则，完全继承上面那条 0.9em —— 那样调教师会连地点一起动。
   单独一条、写在后面（同级选择器后者胜出），两项才真正独立。 */
.course-info.course-teacher {
  font-size: calc(0.9em * var(--fs-course-teacher, 1));
}

.conflict-tag {
  align-self: flex-start;
  margin-top: 4px;
  --van-tag-warning-color: color-mix(in srgb, #ff976a 92%, var(--theme-bg-color));
  --van-tag-text-color: #fff;
}

.conflict-count-badge {
  position: absolute;
  top: 4px;
  right: 4px;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  border-radius: 999px;
  background: color-mix(in srgb, #ee0a24 88%, var(--theme-bg-color));
  color: #fff;
  font-size: 9px;
  font-weight: 800;
  line-height: 14px;
  text-align: center;
  box-shadow: 0 2px 8px rgba(238, 10, 36, 0.24);
}

.is-expanded .conflict-count-badge {
  top: 8px;
  right: 8px;
  min-width: 18px;
  height: 18px;
  line-height: 18px;
  font-size: 10px;
}

.is-expanded .course-info {
  align-items: flex-start;
  overflow: visible;
  white-space: normal;
  opacity: 0.9;
  line-height: 1.5;
  margin-bottom: 8px;
}

.loc-icon {
  /* 图标跟着自己那一行走：文字放大而图标不动的话，📍 会缩成一个小点。 */
  font-size: calc(8px * var(--fs-course-location, 1));
  opacity: 0.7;
  flex-shrink: 0;
}

.course-teacher .loc-icon {
  font-size: calc(8px * var(--fs-course-teacher, 1));
}

/* The flex container's own text-overflow never reached the text (it is an anonymous flex item), so a
   long room name was cut mid-glyph. Giving the text its own box lets the ellipsis work. */
.loc-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.is-expanded .loc-text {
  overflow: visible;
  overflow-wrap: anywhere;
  white-space: normal;
}

.is-expanded .loc-icon {
  font-size: calc(10px * var(--fs-course-location, 1));
}

.is-expanded .course-teacher .loc-icon {
  font-size: calc(10px * var(--fs-course-teacher, 1));
}

/* ── 已经上过的课 ────────────────────────────────────────────────────────────
   去色 + 降透明度 + 课程名划掉。比参考图明显一些，因为要在手机的户外屏幕上还看得出来。
   刻意与"停课"（schedule.isCancelled）区分：停课是这节课根本没发生，不做删除线；
   上过是发生过了，划掉。两者一眼要能分开。
   灰色是这节课的状态，不是悬停效果：点按（手机上会把 :hover 粘住）、聚焦、按下、
   拖动时略放大、点开卡片，都继续保持去色和删除线。 */
.course-block.is-past,
.course-block.is-past:hover:not(.is-conflicting),
.course-block.is-past:active:not(.is-conflicting),
.course-block.is-past:focus:not(.is-conflicting),
.course-block.is-past:focus-visible:not(.is-conflicting),
.course-block.is-past.is-expanded:not(.is-conflicting),
.course-block.is-past.is-dragging:not(.is-conflicting) {
  filter: grayscale(1);
  opacity: 0.6;
}

.course-block.is-past .course-name,
.course-block.is-past .course-info,
.course-block.is-past .course-period {
  text-decoration: line-through;
  text-decoration-thickness: 1px;
}

.course-block.is-past .course-accent {
  opacity: 0.3;
}

/* 变灰会把红色描边也滤成灰色，叠在一起时就看不出冲突。冲突优先：划线还留着，红框和半透明按原样。
   悬停、按下、聚焦、放大同样保持红色，否则点开后的冲突课会丢掉这层提示。 */
.course-block.is-past.is-conflicting,
.course-block.is-past.is-conflicting:hover,
.course-block.is-past.is-conflicting:active,
.course-block.is-past.is-conflicting:focus,
.course-block.is-past.is-conflicting:focus-visible,
.course-block.is-past.is-conflicting.is-expanded,
.course-block.is-past.is-conflicting.is-dragging {
  filter: none;
  opacity: 1;
}

.course-block.is-past.is-conflicting .course-accent {
  opacity: 0.85;
}

.course-period {
  font-size: calc(9px * var(--fs-course-period, 1));
  font-weight: 500;
  color: var(--theme-body-text);
  opacity: 0.5;
  margin-top: auto;
  text-align: right;
  /* On a 360px screen a column is about 40px wide, and "3-4节" used to break after the dash. */
  white-space: nowrap;
}

.is-expanded .course-period {
  font-size: calc(10px * var(--fs-course-period, 1));
  opacity: 0.7;
  margin-top: 8px;
}

/* ── 1 节卡 + 放大字号：宁可少一行，也不裁字 ─────────────────────────────────
   span=1 的卡片内容区只有 34px（50px 行高 − 4px 缝隙 − 12px 内边距）。130% 下光是
   「名称一行 16.5px + 地点 15px + 节次 14px」就超过 45px，三行怎么排都放不下 —— 那就会
   裁掉最下面那行的一半，字是断的。按需求里的优先级取舍：名称 P0、地点 P0、节次 P1；
   而且节次本来就由格子的行位置和时间列说明着。所以这里把名称压到一行、暂不显示节次，
   让两行 P0 信息都完整。100%（或只调小）时 .is-text-enlarged 不会出现，规则不生效。
   展开态不套这条：那时卡片本身可滚动（见 .is-expanded 的 overflow-y），没有裁字的说法。 */
.course-block.is-single-period.is-text-enlarged:not(.is-expanded) .course-name {
  -webkit-line-clamp: 1;
}

.course-block.is-single-period.is-text-enlarged:not(.is-expanded) .course-period {
  display: none;
}
</style>
