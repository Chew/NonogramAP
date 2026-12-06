import { reactive } from 'vue'
import { game, hooks, type ClueText, type Puzzle } from './store'

export const board = reactive({
  rows: 0,
  cols: 0,
  topClues: [] as number[][],
  leftClues: [] as number[][],
  solution: [] as number[][][],
  /** State: 0 empty, 1 filled(black), -1 marked (white), 0.5/0.6 question marks, 1000 error */
  cells: [] as number[][],
  topShown: [] as ClueText[][],
  leftShown: [] as ClueText[][],
  topDone: [] as boolean[][],
  leftDone: [] as boolean[][],
  topNew: [] as boolean[][],
  leftNew: [] as boolean[][],
  maxTop: 0,
  maxLeft: 0,
  cellSize: 1,
  drawAction: 'mouse',
  tipCells: {} as Record<string, string>,
  won: false,
})

let highScore = -1 // start -1 so score 0 counts as a new high score the first time
let rowComplete: boolean[] = []
let colComplete: boolean[] = []
let drawing = false
let activePointerId: number | null = null
let drawActionMouse = 'black'
let replacingColor: number | null = null
let lastCellSetR = -1
let lastCellSetC = -1
let lastCellSetV: string | number = -1
let ignoreInputs = false
let globalListenersAdded = false

export function updateNextUnlockCount() {
  if (game.missingLocations && game.missingLocations.length > 0) {
    const nextUnlock = Math.min(...game.missingLocations)
    if (nextUnlock - 67 <= 0) {
      game.nextUnlockText = 'done!'
    } else {
      game.nextUnlockText = String(nextUnlock - 67)
    }
  } else {
    game.nextUnlockText = 'done!'
  }
}

export function updateCellSize() {
  const CARD_PADDING = 16
  const wrapW = Math.max(0, window.innerWidth * 0.9 - CARD_PADDING * 2)
  const wrapH = Math.max(0, window.innerHeight * 0.95 - CARD_PADDING * 2)
  const colsTotal = (board.cols + board.maxLeft) || 1
  const rowsTotal = (board.rows + board.maxTop) || 1
  board.cellSize = Math.max(8, Math.floor(Math.min(wrapW / colsTotal, wrapH / rowsTotal))) / 1.1
}

function isLineComplete(line: number[], solutionLine: number[][]) {
  let target = 0
  for (let i = 0; i < line.length; i++) {
    const isBlack = solutionLine[i]![0] === 1
    if (isBlack) target++
    if ((line[i] === 1) !== isBlack) return false
  }
  return target > 0
}

function greyLineClues(side: 'top' | 'left', lineIndex: number) {
  const done = side === 'top' ? board.topDone[lineIndex]! : board.leftDone[lineIndex]!
  for (let i = 0; i < done.length; i++) done[i] = true
}

function autoGreyCompletedClues() {
  for (let r = 0; r < board.rows; r++) {
    const complete = isLineComplete(board.cells[r]!, board.solution[r]!)
    if (complete && !rowComplete[r]) greyLineClues('left', r)
    rowComplete[r] = complete
  }
  for (let c = 0; c < board.cols; c++) {
    const complete = isLineComplete(
      board.cells.map((row) => row[c]!),
      board.solution.map((row) => row[c]!),
    )
    if (complete && !colComplete[c]) greyLineClues('top', c)
    colComplete[c] = complete
  }
}

function revealClue(side: number, lineIndex: number, itemIndex: number, value: ClueText, isNew: boolean) {
  const clues = side === 0 ? board.topClues : board.leftClues
  const shown = side === 0 ? board.topShown : board.leftShown
  const news = side === 0 ? board.topNew : board.leftNew
  if (lineIndex < 0 || lineIndex >= clues.length) return
  if (itemIndex < 0 || itemIndex >= clues[lineIndex]!.length) return
  shown[lineIndex]![itemIndex] = value
  if (isNew) news[lineIndex]![itemIndex] = true
}

/* Apply unlocks for a given score value: reveals clue lines in the unlock order. */
function applyUnlocksForScore(nclues: number) {
  game.ncluesshown = Math.max(game.ncluesshown || 0, nclues + 1)

  for (const arr of board.topNew) arr.fill(false)
  for (const arr of board.leftNew) arr.fill(false)

  const valToUnlock = game.unlockKeys[nclues]!

  let readyToUnlock = false
  for (const v of game.unlockOrder) {
    const u = v[0]
    if (u) {
      const side = Number(u[0])
      const lineIndex = Number(u[1])
      const hintIndex = Number(u[2])
      if (isNaN(side) || isNaN(lineIndex) || isNaN(hintIndex)) continue
      revealClue(side, lineIndex, hintIndex, u[3] as ClueText, readyToUnlock)
    }
    if (v[1] > valToUnlock) {
      break
    }
    if (v[1] == valToUnlock) {
      readyToUnlock = true
    }
  }

  if (game.unlockKeys[nclues + 1] == game.unlockKeys[game.nclues]) {
    game.inLogicText = `${game.unlockKeys[nclues + 1] === undefined ? 'done!' : game.unlockKeys[nclues + 1]}`
  } else {
    if (game.unlockKeys[game.nclues] === undefined) {
      game.inLogicText = `${game.unlockKeys[nclues + 1]} now (${game.unlockKeys[game.unlockKeys.length - 1]} total)`
    } else {
      game.inLogicText = `${game.unlockKeys[nclues + 1]} now (${game.unlockKeys[game.nclues]} total)`
    }
  }
}

function playAudio(file: string, defaultVolume: number) {
  const volume = parseFloat(localStorage.getItem('alertVolume') || String(defaultVolume))
  if (isNaN(volume) || volume <= 0) return
  const audio = new Audio(file)
  audio.volume = volume
  audio.play().catch(() => {})
}

export function playDing() {
  playAudio('/ding.mp3', 0.3)
}

function decideActionFromEvent(ev: PointerEvent) {
  if (board.drawAction === 'mouse') {
    if (ev.pointerType === 'touch' || ev.pointerType === 'pen' || ev.button === 0) {
      if (ev.shiftKey) {
        return 'cross'
      }
      return 'black'
    }
    if (ev.button === 1) return 'erase' // middle
    if (ev.button === 2) return 'white' // right
  }
  return board.drawAction
}

function setCellState(r: number, c: number, actionIn: string, force = false) {
  let action = actionIn
  let prev: number | undefined
  if (!force) {
    if (ignoreInputs) return
    if (r < 0 || r >= board.rows || c < 0 || c >= board.cols) return
    if (r === lastCellSetR && c === lastCellSetC) {
      if (action === lastCellSetV) {
        return
      }
    }
    if (action != drawActionMouse) {
      return
    }
    if (board.cells[r]![c] == 1 || board.cells[r]![c] == -1) {
      return
    }
    const sol = board.solution[r]![c]!
    if ((sol[0] == 1 && action === 'white') || (sol[0] == -1 && action === 'black')) {
      action = 'error'
    }

    if (action == 'white' || action == 'black') {
      if (sol[1]! > game.unlockKeys[Math.min(game.ncluesshown, game.unlockKeys.length - 1)]!) {
        action = 'error'
      }
    }

    lastCellSetR = r
    lastCellSetC = c
    lastCellSetV = action
    prev = board.cells[r]![c]
    if (
      action !== 'erase' &&
      !(action === 'cross' && (prev === 0.5 || prev === 0.6)) &&
      replacingColor !== prev
    ) {
      lastCellSetR = -1
      return
    }
  }

  if (!force) {
    playAudio('/b1.ogg', 0.4)
  }

  let newState: number | undefined
  if (action === 'black') newState = 1
  else if (action === 'white') newState = -1
  else if (action === 'erase') newState = 0
  else if (action === 'cross') {
    if (board.cells[r]![c] === 0.5) {
      newState = 0.6
    } else if (board.cells[r]![c] === 0.6) {
      newState = 0
    } else {
      newState = 0.5
    }
  } else if (action.startsWith('error')) {
    if (action === 'error') {
      newState = 1000
      ignoreInputs = true
      setTimeout(() => {
        ignoreInputs = false
        setCellState(r, c, 'erase', true)
      }, 2000)
    }
  }
  if (newState === undefined || prev === newState) return
  board.cells[r]![c] = newState

  if (!force) {
    checkAndUpdate()
  }
}

function markCellAsTip(r: number, c: number, cls: string) {
  const key = `${r},${c}`
  board.tipCells[key] = cls
  setTimeout(() => {
    delete board.tipCells[key]
  }, 2000)
}

/* Update correct markings count and apply unlocks / checks. */
export function checkAndUpdate(showTip = false) {
  if (!board.solution || !Array.isArray(board.solution) || board.solution.length !== board.rows) {
    game.filledText = '—'
    game.nextUnlockText = '—'
    game.inLogicText = '—'
    return
  }
  let correct = 0
  let filled = 0
  let locLowestNotKnown: [number, number, number] | null = null
  let lowestIncorrect = Infinity

  for (let r = 0; r < board.rows; r++) {
    const solRow = board.solution[r] || new Array(board.cols).fill(0)
    for (let c = 0; c < board.cols; c++) {
      const sol = solRow[c]!
      const st = board.cells[r]![c]!
      if (st == 1 || st == -1) {
        filled += 1
      }
      if (sol[0] === st) {
        correct += 1
      } else {
        if (sol[1]! < lowestIncorrect) {
          lowestIncorrect = sol[1]!
          locLowestNotKnown = [r, c, sol[2]!]
        }
      }
    }
  }

  game.filledText = filled + ' / ' + board.rows * board.cols
  game.nfilled = filled

  if (showTip) {
    if (locLowestNotKnown === null) return
    if (lowestIncorrect > game.unlockKeys[Math.min(game.ncluesshown, game.unlockKeys.length - 1)]!) return
    const [r, c, s] = locLowestNotKnown
    if (s == 0) {
      for (let rr = 0; rr < board.rows; rr++) {
        markCellAsTip(rr, c, 'tip-next')
      }
    }
    if (s == 1) {
      for (let cc = 0; cc < board.cols; cc++) {
        markCellAsTip(r, cc, 'tip-next')
      }
    }
    return
  }

  autoGreyCompletedClues()

  // track high score and apply unlocks when a new high is reached
  if (correct > highScore) {
    if (game.isConnected && game.unlockOrder) {
      const pvh = highScore
      highScore = correct
      hooks.findAndDetermineChecks(pvh, correct)

      if (highScore === game.unlockKeys[game.unlockKeys.length - 1]) {
        board.won = true
        hooks.sendGoal()
        wonGameSave()
      }
    }
    hooks.saveBoard(board.cells)
  }

  for (let i = 0; i <= game.unlockKeys.length; i++) {
    if (
      (game.showAllClues || correct >= game.unlockKeys[Math.min(i, game.unlockKeys.length - 1)]!) &&
      game.nclues > i
    ) {
      applyUnlocksForScore(i)
    }
  }
}

function wonGameSave() {
  if (game.solo) {
    const completed: string[] = JSON.parse(window.localStorage.getItem('completed_solo_puzzles') || 'null') || []
    if (!completed.includes(game.soloParam)) {
      completed.push(game.soloParam)
    }
    window.localStorage.setItem('completed_solo_puzzles', JSON.stringify(completed))
  }
}

export function gotSaveData(savedata: [number, number[][]] | null | 'null') {
  if (!savedata || savedata === 'null') {
    game.ncorrectServer = 0
    return
  }
  if (savedata[0] <= game.ncorrectServer) {
    return
  }
  game.ncorrectServer = savedata[0]
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      const st = savedata[1][r]![c]
      if (st == 1) {
        setCellState(r, c, 'black', true)
      } else if (st == -1) {
        setCellState(r, c, 'white', true)
      }
    }
  }
  checkAndUpdate()
  updateNextUnlockCount()
}

/* Pointer handlers */
export function onCellPointerDown(ev: PointerEvent, r: number, c: number) {
  ev.preventDefault()
  try {
    ;(ev.currentTarget as Element).setPointerCapture(ev.pointerId)
  } catch {
    /* ignore */
  }
  drawing = true
  activePointerId = ev.pointerId
  drawActionMouse = decideActionFromEvent(ev)
  replacingColor = board.cells[r]![c]!
  setCellState(r, c, drawActionMouse)
}

export function onCellPointerEnter(ev: PointerEvent, r: number, c: number) {
  if (!drawing || activePointerId !== ev.pointerId) {
    return
  }
  setCellState(r, c, drawActionMouse)
}

export function onCellPointerUp(ev: PointerEvent) {
  try {
    ;(ev.currentTarget as Element).releasePointerCapture(ev.pointerId)
  } catch {
    /* ignore */
  }
  drawing = false
  activePointerId = null
  lastCellSetV = -1
}

export function setMode(m: string) {
  board.drawAction = m
}

/* Clue click handler: toggles "done" and fades item a bit */
export function onClueClick(type: 'top' | 'left', line: number, index: number) {
  const done = type === 'top' ? board.topDone : board.leftDone
  done[line]![index] = !done[line]![index]
}

function addGlobalListeners() {
  if (globalListenersAdded) return
  globalListenersAdded = true

  window.addEventListener('resize', updateCellSize)

  /* Global pointermove for dragging across cells */
  document.addEventListener('pointermove', (ev) => {
    if (!drawing || activePointerId !== ev.pointerId) return
    const el = document.elementFromPoint(ev.clientX, ev.clientY)
    if (!el) return
    const cellEl = (el.classList && el.classList.contains('cell') ? el : el.closest && el.closest('.cell')) as
      | HTMLElement
      | null
    if (!cellEl) return
    setCellState(Number(cellEl.dataset.r), Number(cellEl.dataset.c), drawActionMouse)
  })

  document.addEventListener('pointerup', () => {
    drawing = false
    activePointerId = null
  })

  window.addEventListener('keydown', (e) => {
    if (!game.started) return
    if (e.key === 'w') setMode('white')
    if (e.key === 'b') setMode('black')
    if (e.key === 'e') setMode('erase')
  })
}

export function startEverything(puzzleIn: string | Puzzle) {
  const puzzle: Puzzle = typeof puzzleIn === 'string' ? JSON.parse(puzzleIn) : puzzleIn

  const topClues = puzzle.C[0]
  const leftClues = puzzle.C[1]

  board.topClues = topClues
  board.leftClues = leftClues
  board.cols = topClues.length
  board.rows = leftClues.length
  board.solution = puzzle.S
  board.maxTop = Math.max(0, ...topClues.map((a) => a.length))
  board.maxLeft = Math.max(0, ...leftClues.map((a) => a.length))
  board.cells = new Array(board.rows).fill(0).map(() => new Array(board.cols).fill(0))
  board.topShown = topClues.map((col) => new Array<ClueText>(col.length).fill(null))
  board.leftShown = leftClues.map((row) => new Array<ClueText>(row.length).fill(null))
  board.topDone = topClues.map((col) => new Array<boolean>(col.length).fill(false))
  board.leftDone = leftClues.map((row) => new Array<boolean>(row.length).fill(false))
  board.topNew = topClues.map((col) => new Array<boolean>(col.length).fill(false))
  board.leftNew = leftClues.map((row) => new Array<boolean>(row.length).fill(false))
  board.tipCells = {}
  board.won = false
  board.drawAction = 'mouse'
  rowComplete = new Array(board.rows).fill(false)
  colComplete = new Array(board.cols).fill(false)
  highScore = -1

  if (game.solo) {
    game.missingLocations = []
  }

  game.unlockOrder = puzzle.G
  game.unlockKeys = [0]
  for (const k of game.unlockOrder) {
    const valueToAdd = k[1]
    if (!game.unlockKeys.includes(valueToAdd)) {
      game.unlockKeys.push(valueToAdd)
      if (game.solo) {
        game.missingLocations.push(valueToAdd + 67)
      }
    }
  }

  game.ncorrectServer = 0
  updateNextUnlockCount()

  updateCellSize()
  addGlobalListeners()
  setTimeout(() => updateCellSize(), 1000)

  checkAndUpdate()
}
