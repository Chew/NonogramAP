<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const rows = ref('5')
const cols = ref('5')
const gimmick = ref('0')
const puzzleNumber = ref('')
const puzzleCount = ref(0)
const sizes = ['5', '8', '10', '15', '20', '25']
const gimmicks = [
  { value: '0', label: 'No gimmicks' },
  { value: '1', label: 'Odd/Even' },
  { value: '2', label: 'One of Two' },
  { value: '3', label: 'Plus and Minus' },
  { value: '4', label: '*EVERYTHING*' },
]

const infoOpen = ref(false)
const gimmickWrap = ref<HTMLElement | null>(null)

async function updateForSelection() {
  try {
    const res = await fetch('/solo_puzzles/ps.txt')
    if (!res.ok) throw new Error('File not found')
    const txt = await res.text()
    const lines = txt.split(/\r?\n/).filter((l) => l.trim().length > 0)

    let found = false
    let total = 0
    for (const line of lines) {
      const parts = line.trim().split(/[\s,]+/) // accept space or comma separators
      if (parts.length < 4) continue
      const [r, c, g, countStr] = parts
      if (String(r) === rows.value && String(c) === cols.value && String(g) === gimmick.value) {
        const n = parseInt(countStr!, 10)
        if (!isNaN(n)) total = n
        found = true
        break
      }
    }

    puzzleCount.value = found && total > 0 ? total : 0
    puzzleNumber.value = puzzleCount.value > 0 ? '1' : ''
    updateTotal.value = total
  } catch (err) {
    console.error(err)
    puzzleCount.value = 0
    puzzleNumber.value = ''
    updateTotal.value = 0
  }
}

const updateTotal = ref(0)

function playSpecific() {
  window.location.assign(`/?solo=${rows.value}_${cols.value}_${gimmick.value}_${puzzleNumber.value}`)
}

function onDocumentClick(e: MouseEvent) {
  if (gimmickWrap.value && !gimmickWrap.value.contains(e.target as Node)) {
    infoOpen.value = false
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') infoOpen.value = false
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onKeydown)
  updateForSelection()
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="solo-page">
    <main class="card" role="main">
      <div class="header">
        <div class="logo">🤔</div>
        <div>
          <h1>Nonograhmm Solo Collection</h1>
          <p class="sub">Pick a board size and gimmick</p>
        </div>
      </div>

      <div class="how-to-play">
        <h2>How to Play</h2>
        <ul>
          <li>Click cells to mark them as filled (black) or empty (white).</li>
          <li>You can left- and right-click for black/white, or toggle input modes on the sidebar.</li>
          <li>Use the numbers to deduce which cells should be filled.</li>
          <li>
            A ? means you haven't unlocked that clue yet, but it will be at least 1! There are other "gimmick" clues as
            well.
          </li>
          <li>Mark all cells that you can and you'll unlock new clues.</li>
          <li>When you mark a cell incorrectly or mark a cell you can't possibly know yet, it will flash yellow.</li>
        </ul>
      </div>

      <div class="controls" aria-label="Controls" style="gap: 6px">
        <div class="row">
          <label for="rowsSelect"># Columns</label>
          <select id="rowsSelect" aria-label="Number of rows" v-model="rows" @change="updateForSelection">
            <option v-for="s in sizes" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>
        <div class="row">
          <label for="colsSelect"># Rows</label>
          <select id="colsSelect" aria-label="Number of columns" v-model="cols" @change="updateForSelection">
            <option v-for="s in sizes" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>

        <div class="row">
          <label for="gimmickSelect">Gimmick</label>
          <div ref="gimmickWrap" class="gimmick-wrap">
            <select id="gimmickSelect" aria-label="Gimmick" v-model="gimmick" @change="updateForSelection">
              <option v-for="g in gimmicks" :key="g.value" :value="g.value">{{ g.label }}</option>
            </select>

            <button
              id="gimmickInfoBtn"
              type="button"
              class="info-btn"
              :aria-expanded="infoOpen"
              aria-controls="gimmickInfo"
              title="Gimmick info"
              @click.stop="infoOpen = !infoOpen"
            >
              ?
            </button>

            <div
              id="gimmickInfo"
              class="gimmick-info"
              :class="{ open: infoOpen }"
              role="region"
              :aria-hidden="!infoOpen"
            >
              <div style="color: #e6eef6; font-weight: 600; margin-bottom: 6px">Gimmick info</div>
              <div style="margin-bottom: 6px"><strong>Odd/Even</strong><br />Ω: number is odd<br />E: number is even</div>
              <div style="margin-bottom: 6px">
                <strong>One of Two</strong><br />/: number is one of two possible values (e.g., "2/4" means the number is
                either 2 or 4)
              </div>
              <div>
                <strong>Plus and Minus</strong><br />-: number is at most a certain value (e.g., "3-" means the number is
                1, 2, or 3)<br />+: number is at least a certain value (e.g., "3+" means the number is 3 or greater)
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <label for="clearedInfo">Info</label>
          <input id="clearedInfo" type="text" readonly :value="`Number of puzzles: ${updateTotal}`" />
        </div>

        <div class="actions" aria-hidden="false">
          <div class="action-row">
            <div class="play-row">
              <button id="btnPlaySpecific" type="button" @click="playSpecific">Play puzzle:</button>
              <select id="puzzleNumber" aria-label="Puzzle number" v-model="puzzleNumber">
                <option v-for="n in puzzleCount" :key="n" :value="String(n)">#{{ n }}</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.solo-page {
  --bg: #0b0f14;
  --card: #0f1720;
  --muted: #98a0aa;
  --accent: #7c5cff;
  --glass: rgba(255, 255, 255, 0.03);
  --radius: 12px;
  box-sizing: border-box;
  min-height: 100vh;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial;
  background:
    radial-gradient(1200px 600px at 10% 10%, rgba(124, 92, 255, 0.12), transparent),
    radial-gradient(800px 400px at 90% 90%, rgba(0, 180, 190, 0.06), transparent), var(--bg);
  color: #e6eef6;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
}

.solo-page * {
  box-sizing: border-box;
}

.card {
  width: 100%;
  max-width: 400px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.02), rgba(255, 255, 255, 0.01));
  border: 1px solid rgba(255, 255, 255, 0.04);
  box-shadow: 0 8px 30px rgba(2, 6, 23, 0.6);
  border-radius: var(--radius);
  padding: 5px;
  backdrop-filter: blur(6px);
}

.header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.logo {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  background: linear-gradient(135deg, var(--accent), #3ee7c6);
  display: grid;
  place-items: center;
  font-weight: 700;
  color: #061226;
  box-shadow:
    0 6px 18px rgba(124, 92, 255, 0.18),
    inset 0 -4px 12px rgba(0, 0, 0, 0.2);
}

h1 {
  font-size: 16px;
  margin: 0;
}

p.sub {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}

.how-to-play {
  margin-bottom: 20px;
  padding: 14px;
  background: rgba(124, 92, 255, 0.08);
  border: 1px solid rgba(124, 92, 255, 0.2);
  border-radius: 10px;
  max-height: 35vh;
  overflow-y: auto;
}

.how-to-play h2 {
  font-size: 12px;
  margin: 0 0 8px 0;
  color: #7c5cff;
}

.how-to-play ul {
  margin: 0;
  padding-left: 20px;
  font-size: 12px;
  line-height: 1.4;
  color: var(--muted);
}

.controls {
  display: grid;
  margin-top: 8px;
  width: 100%;
  max-height: 70vh;
  overflow-y: auto;
}

.controls > * {
  min-width: 0;
}

.row {
  display: flex;
  gap: 10px;
  align-items: center;
}

label {
  font-size: 13px;
  color: var(--muted);
  min-width: 86px;
}

select,
input[type='text'],
button {
  background: var(--glass);
  border: 1px solid rgba(255, 255, 255, 0.04);
  color: inherit;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 14px;
  outline: none;
}

/* dark dropdown background + darker options */
select {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.02), rgba(255, 255, 255, 0.01));
  color: #e6eef6;
}

option {
  background: var(--card);
  color: #e6eef6;
}

select:focus,
input:focus,
button:focus {
  box-shadow: 0 0 0 4px rgba(124, 92, 255, 0.12);
}

input[readonly] {
  color: var(--muted);
  cursor: default;
}

.actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 6px;
}

.action-row {
  width: 100%;
  display: block;
}

.action-row .play-row button {
  padding: 12px 14px;
  font-weight: 600;
  background: linear-gradient(180deg, var(--accent), #7063a7);
  border: none;
  color: #061226;
  cursor: pointer;
  border-radius: 10px;
  transition:
    transform 0.12s ease,
    box-shadow 0.12s ease;
}

.action-row .play-row button:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 30px rgba(7, 11, 22, 0.6);
}

.play-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

/* button first, select narrow */
.play-row button {
  flex: 1;
}

.play-row select {
  flex: 0 0 80px;
  min-width: 60px;
}

.gimmick-wrap {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
}

.info-btn {
  background: var(--glass);
  border: 1px solid rgba(255, 255, 255, 0.04);
  color: inherit;
  padding: 6px 8px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 700;
}

.gimmick-info {
  position: absolute;
  top: calc(100% - 100px);
  left: 0;
  min-width: 260px;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.82), rgba(0, 0, 0, 0.71));
  border: 1px solid rgba(255, 255, 255, 0.04);
  padding: 10px;
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(2, 6, 23, 0.6);
  color: var(--muted);
  font-size: 13px;
  display: none;
  z-index: 30;
}

.gimmick-info.open,
/* show tooltip on hover as well */
.gimmick-wrap:hover .gimmick-info {
  display: block;
}
</style>
