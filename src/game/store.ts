import { reactive } from 'vue'

export type ClueText = number | string | null

/** [ [side, lineIndex, hintIndex, value] | null, unlockKey ] */
export type UnlockEntry = [(number | string)[] | null, number]

export interface Puzzle {
  /** [topClues, leftClues] */
  C: [number[][], number[][]]
  /** solution[r][c] = [state, unlockKey, lineType] */
  S: number[][][]
  G: UnlockEntry[]
}

export interface PopupNode {
  text: string
  color?: string
  bold?: boolean
  title?: string
}

export interface Popup {
  id: number
  nodes: PopupNode[]
}

export const game = reactive({
  solo: false,
  soloParam: '',
  started: false,
  isConnected: false,
  showAllClues: false,
  hasTips: true,
  nclues: 0,
  ncluesshown: 0,
  nfilled: 0,
  ncorrectServer: 0,
  slot: 0,
  unlockOrder: [] as UnlockEntry[],
  unlockKeys: [0] as number[],
  checkedLocations: [] as number[],
  missingLocations: [] as number[],
  modeLabel: '',
  timerText: '00:00',
  filledText: '—',
  nextUnlockText: '—',
  inLogicText: '—',
  popups: [] as Popup[],
})

export const login = reactive({
  hostport: '',
  name: '',
  password: '',
  alertVolume: 0.3,
  messageDuration: 5,
  buttonColor: '',
  errorText: '',
  errorIsOldGame: false,
})

/** Callbacks wired up at runtime to avoid circular imports between the board and the AP connection. */
export const hooks: {
  findAndDetermineChecks: (prev: number, total: number) => void
  sendGoal: () => void
  saveBoard: (cells: number[][]) => void
} = {
  findAndDetermineChecks: () => {},
  sendGoal: () => {},
  saveBoard: () => {},
}

export function getUrlParameter(name: string): string {
  const params = new URLSearchParams(location.search)
  return params.get(name) ?? ''
}
