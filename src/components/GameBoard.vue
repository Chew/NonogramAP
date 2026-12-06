<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { board, onCellPointerDown, onCellPointerEnter, onCellPointerUp, onClueClick } from '../game/board'

const grid = ref<HTMLElement | null>(null)
const rossImg = ref<HTMLImageElement | null>(null)
const merged = ref<HTMLElement | null>(null)

const gridStyle = computed(() => ({
  '--cols': board.cols,
  '--rows': board.rows,
  '--cell-size': board.cellSize + 'px',
  gridTemplateColumns: `repeat(${board.maxLeft}, var(--cell-size)) repeat(${board.cols}, var(--cell-size))`,
  gridTemplateRows: `repeat(${board.maxTop}, calc(var(--clue-font) * 1.6)) repeat(${board.rows}, var(--cell-size))`,
}))

/** Major gridlines: after the clue area and every 5 puzzle cells. */
function majorClasses(colStart: number, colEnd: number, rowStart: number, rowEnd: number) {
  const classes: string[] = []
  if (colEnd === board.maxLeft + 1 || (colStart > board.maxLeft && (colStart - board.maxLeft) % 5 === 0)) {
    classes.push('major-v')
  }
  if (rowEnd === board.maxTop + 1 || (rowStart > board.maxTop && (rowStart - board.maxTop) % 5 === 0)) {
    classes.push('major-h')
  }
  return classes
}

function topClueStyle(c: number, i: number) {
  const len = board.topClues[c]!.length
  const rowStart = board.maxTop - len + 1 + i
  const colStart = board.maxLeft + 1 + c
  return {
    gridColumn: `${colStart} / ${colStart + 1}`,
    gridRow: `${rowStart} / ${rowStart + 1}`,
  }
}

function topClueClasses(c: number, i: number) {
  const len = board.topClues[c]!.length
  const rowStart = board.maxTop - len + 1 + i
  const colStart = board.maxLeft + 1 + c
  return [
    'clue-cell',
    'top',
    ...majorClasses(colStart, colStart + 1, rowStart, rowStart + 1),
    { done: board.topDone[c]![i], new: board.topNew[c]![i] },
  ]
}

function leftClueStyle(r: number, i: number) {
  const len = board.leftClues[r]!.length
  const colStart = board.maxLeft - len + 1 + i
  const rowStart = board.maxTop + 1 + r
  return {
    gridColumn: `${colStart} / ${colStart + 1}`,
    gridRow: `${rowStart} / ${rowStart + 1}`,
  }
}

function leftClueClasses(r: number, i: number) {
  const len = board.leftClues[r]!.length
  const colStart = board.maxLeft - len + 1 + i
  const rowStart = board.maxTop + 1 + r
  return [
    'clue-cell',
    'left',
    ...majorClasses(colStart, colStart + 1, rowStart, rowStart + 1),
    { done: board.leftDone[r]![i], new: board.leftNew[r]![i] },
  ]
}

function cellStyle(r: number, c: number) {
  const colStart = board.maxLeft + 1 + c
  const rowStart = board.maxTop + 1 + r
  return {
    gridColumn: `${colStart} / ${colStart + 1}`,
    gridRow: `${rowStart} / ${rowStart + 1}`,
  }
}

function cellClasses(r: number, c: number) {
  const colStart = board.maxLeft + 1 + c
  const rowStart = board.maxTop + 1 + r
  const state = board.cells[r]![c]
  const tip = board.tipCells[`${r},${c}`]
  return [
    'cell',
    ...majorClasses(colStart, colStart + 1, rowStart, rowStart + 1),
    {
      filled: state === 1,
      marked: state === -1,
      cross: state === 0.5,
      cross2: state === 0.6,
      error: state === 1000,
    },
    tip,
  ]
}

function topTitle(c: number, i: number) {
  const shown = board.topShown[c]![i]
  const revealed = shown !== null && shown !== undefined
  return `Column ${c + 1} clue ${revealed ? shown : '?'}${revealed ? '' : ' (hidden)'}`
}

function leftTitle(r: number, i: number) {
  const shown = board.leftShown[r]![i]
  const revealed = shown !== null && shown !== undefined
  return `Row ${r + 1} clue ${revealed ? shown : '?'}${revealed ? '' : ' (hidden)'}`
}

function clueText(shown: number | string | null | undefined) {
  return shown !== null && shown !== undefined ? shown : '?'
}

/* Win animation: yes.png fades in over the grid, then flies into the top-left clue area. */
function showRoss() {
  const img = rossImg.value
  const mergedEl = merged.value
  const gridEl = grid.value
  if (!img || !mergedEl || !gridEl) return

  img.style.maxWidth = '90%'
  img.style.maxHeight = '90%'
  img.style.objectFit = 'contain'

  const gridRect = gridEl.getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight
  const centerX = gridRect.left + gridRect.width / 2
  const centerY = gridRect.top + gridRect.height / 2
  const initialScale = Math.min(
    1.25,
    (Math.min(gridRect.width, gridRect.height) * 0.9) / (Math.min(vw, vh) * 0.5) || 1,
  )

  img.style.position = 'fixed'
  img.style.left = centerX + 'px'
  img.style.top = centerY + 'px'
  img.style.transform = `translate(-50%,-50%) scale(${initialScale})`
  img.style.opacity = '0'
  img.style.transition = 'opacity 2000ms ease, transform 1000ms cubic-bezier(.2,.8,.2,1) 1200ms'
  img.style.zIndex = '9999'
  img.style.pointerEvents = 'none'

  void img.offsetWidth
  requestAnimationFrame(() => {
    img.style.opacity = '1'
  })

  setTimeout(() => {
    const mergedRect = mergedEl.getBoundingClientRect()
    const targetCX = mergedRect.left + mergedRect.width / 2
    const targetCY = mergedRect.top + mergedRect.height / 2
    const deltaX = targetCX - centerX
    const deltaY = targetCY - centerY
    const finalScale = Math.min(1, (mergedRect.width * 0.9) / (Math.min(vw, vh) * 0.5))

    img.style.transform = `translate(calc(-50% + ${deltaX}px), calc(-50% + ${deltaY}px)) scale(${finalScale})`

    const cleanup = () => {
      img.removeEventListener('transitionend', cleanup)
      img.style.transition = ''
      img.style.position = ''
      img.style.left = ''
      img.style.top = ''
      img.style.transform = ''
      img.style.zIndex = ''
      img.style.pointerEvents = ''
      img.style.maxWidth = '90%'
      img.style.maxHeight = '90%'
    }
    img.addEventListener('transitionend', cleanup)
  }, 50)
}

watch(
  () => board.won,
  async (won) => {
    if (!won) return
    await nextTick()
    showRoss()
  },
)
</script>

<template>
  <div class="app" id="app">
    <div class="card" id="appCard">
      <div class="board-wrap" id="boardWrap" @contextmenu.prevent>
        <div id="boardGrid" ref="grid" aria-hidden="false" :style="gridStyle" @contextmenu.prevent>
          <!-- top-left corner spanning the left-clue columns / top-clue rows -->
          <div
            class="clue-cell major-v major-h"
            :style="{
              gridColumn: `1 / ${board.maxLeft + 1}`,
              gridRow: `1 / ${board.maxTop + 1}`,
              background: 'transparent',
            }"
          ></div>

          <template v-for="(col, c) in board.topClues" :key="'top' + c">
            <div
              v-for="(num, i) in col"
              :key="'top' + c + '_' + i"
              :class="topClueClasses(c, i)"
              :style="topClueStyle(c, i)"
              :title="topTitle(c, i)"
              data-type="top"
              @click.stop="onClueClick('top', c, i)"
            >
              {{ clueText(board.topShown[c]![i]) }}
            </div>
          </template>

          <template v-for="(row, r) in board.leftClues" :key="'left' + r">
            <div
              v-for="(num, i) in row"
              :key="'left' + r + '_' + i"
              :class="leftClueClasses(r, i)"
              :style="leftClueStyle(r, i)"
              :title="leftTitle(r, i)"
              data-type="left"
              @click.stop="onClueClick('left', r, i)"
            >
              {{ clueText(board.leftShown[r]![i]) }}
            </div>
          </template>

          <template v-for="(row, r) in board.cells" :key="'row' + r">
            <div
              v-for="(_state, c) in row"
              :key="'cell' + r + '_' + c"
              :class="cellClasses(r, c)"
              :style="cellStyle(r, c)"
              :data-r="r"
              :data-c="c"
              data-role="cell"
              @pointerdown="onCellPointerDown($event, r, c)"
              @pointerenter="onCellPointerEnter($event, r, c)"
              @pointerup="onCellPointerUp($event)"
              @pointercancel="onCellPointerUp($event)"
            ></div>
          </template>

          <div
            v-if="board.won"
            ref="merged"
            class="clue-merged"
            :style="{
              gridColumn: `1 / ${board.maxLeft + 1}`,
              gridRow: `1 / ${board.maxTop + 1}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'transparent',
              pointerEvents: 'none',
            }"
          >
            <img ref="rossImg" src="/yes.png" alt="" style="opacity: 0" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.app {
  width: 100%;
}

.card {
  box-sizing: border-box;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  align-self: stretch;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.03), rgba(255, 255, 255, 0.02));
  border-radius: 12px;
  padding: 8px;
  box-shadow:
    0 6px 30px rgba(0, 0, 0, 0.6),
    inset 0 1px 0 rgba(255, 255, 255, 0.02);
  display: flex;
  flex-direction: row;
  gap: 2px;
  align-items: center;
  width: 100%;
  height: 100%;
  max-width: 100%;
  max-height: 100%;
  overflow: auto;
}

.board-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-grow: 1;
  overflow: visible;
  width: 100%;
  height: 100%;
}

#boardGrid {
  --gap: calc(var(--cell-size) * 0.1);
  --clue-font: calc(var(--cell-size) * 0.6);
  --five-cell-border: calc(var(--cell-size) * 0.05);
  display: grid;
  gap: calc(var(--gap));
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.11), rgba(255, 255, 255, 0.186));
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.03);
  touch-action: none;
  width: auto;
  overflow: visible;
  cursor: crosshair;
  margin: 0 auto;
  padding: 3px;
}

.cell {
  width: var(--cell-size);
  height: var(--cell-size);
  background: rgba(255, 255, 255, 0.125);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  cursor: crosshair;
  transition:
    transform 0.06s ease,
    box-shadow 0.06s ease;
  user-select: none;
  box-sizing: border-box;
}

.clue-cell {
  font-size: var(--clue-font);
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  user-select: none;
  transition:
    opacity 0.18s ease,
    transform 0.12s ease;
  border-radius: 6px;
  color: rgb(255, 255, 255);
  background: linear-gradient(180deg, #3c3c3c, #141414);
  box-sizing: border-box;
  outline: calc(var(--cell-size) * 0.02) solid rgba(255, 255, 255, 0.401);
  outline-offset: 0px;
}

.cell.filled {
  background: linear-gradient(180deg, #3c3c3c, #141414);
}

.cell.marked {
  background: linear-gradient(180deg, #cccccc, #6f6f6f);
}

.cell.error {
  position: relative;
  overflow: hidden;
}

/* Create the cross using ::before and ::after */
.cell.error::before,
.cell.error::after {
  content: '';
  position: absolute;
  background: linear-gradient(to bottom, #ffcc00, #ff6600, #ff0000);
  width: 0;
  height: calc(var(--cell-size) * 0.3);
  top: 50%;
  left: 50%;
}

.cell.error::before {
  transform: translate(-50%, -50%) rotate(45deg);
  animation: expandCross 2.2s ease-out forwards;
}

.cell.error::after {
  transform: translate(-50%, -50%) rotate(-45deg);
  animation: expandCross 2.2s ease-out forwards;
}

@keyframes expandCross {
  0% {
    width: 0;
    opacity: 1;
  }
  100% {
    width: 200%;
    opacity: 0;
  }
}

.cell.tip-next {
  outline: 2px solid #30a34f;
  outline-offset: 2px;
}

.cell.tip-wrong {
  outline: 2px solid #e03e2f;
  outline-offset: 2px;
}

.cell.cross::after {
  content: '?';
  font-size: calc(var(--clue-font) * 0.8);
  line-height: 1;
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.cell.cross2::after {
  content: '??';
  font-size: calc(var(--clue-font) * 0.8);
  line-height: 1;
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.clue-cell.top {
  width: var(--cell-size);
  height: var(--cell-size);
}

.clue-cell.left {
  width: var(--cell-size);
  height: var(--cell-size);
}

.clue-cell.done {
  opacity: 0.36;
  transform: translateY(1px) scale(0.98);
}

.clue-cell.new {
  color: rgb(137, 255, 137);
}

/* Major gridline styles (every 5 cells, first after clue area) */
.cell.major-v,
.clue-cell.major-v {
  border-right: var(--five-cell-border) solid #919191;
}

.cell.major-h,
.clue-cell.major-h {
  border-bottom: var(--five-cell-border) solid #919191;
}
</style>
