import {Client, type ConnectedPacket, type RoomUpdatePacket} from 'archipelago.js'
import { game, hooks, login, getUrlParameter, type Popup, type PopupNode } from './store'
import {
  board,
  checkAndUpdate,
  gotSaveData,
  playDing,
  startEverything,
  updateNextUnlockCount,
} from './board'

const classAddColor = [
  'rgb(6, 217, 217)',
  'rgb(168, 147, 228)',
  'rgb(98, 122, 198)',
  'rgb(255, 223, 0)',
  'rgb(211, 113, 102)',
  'rgb(255, 172, 28)',
  'rgb(155, 89, 182)',
  'rgb(128, 255, 128)',
]
const classAddDesc = [
  'Item class: normal',
  'Item class: progression',
  'Item class: useful',
  'Item class: progression, useful',
  'Item class: trap',
  'Item class: progression, trap',
  'Item class: useful, trap',
  'progression, useful, trap',
]

let timerInterval: ReturnType<typeof setInterval> | null = null
let addedListeners = false
let popupId = 0
const queue: Popup[] = []

interface ConnectSlotData {
  apworld_version: string,
  enables_nonograhmm_hints: number,
  puzzle: string,
  show_all_clues: number
}

export function initLoginFromUrl() {
  let hostport = getUrlParameter('hostport')
  if (!hostport) {
    hostport = getUrlParameter('hostname') + ':' + getUrlParameter('port')
    if (hostport == ':') {
      hostport = ''
    }
  }
  login.hostport = hostport || localStorage.getItem('hostport') || ''
  login.name = getUrlParameter('name') || localStorage.getItem('name') || ''
  login.alertVolume = Number(localStorage.getItem('alertVolume') || 0.3)
  login.messageDuration = Number(localStorage.getItem('messageDuration') || 5)
}

function showLogMessage() {
  const messageDuration = parseFloat(localStorage.getItem('messageDuration') || '5') * 1000
  if (isNaN(messageDuration) || messageDuration <= 0) {
    return
  }
  const message = queue.shift()
  if (!message) return
  game.popups.push(message)

  setTimeout(() => {
    const idx = game.popups.findIndex((p) => p.id === message.id)
    if (idx >= 0) game.popups.splice(idx, 1)
    if (queue.length > 0) {
      showLogMessage()
    }
  }, messageDuration / Math.max(1, queue.length))
}

export function startAP(puzzleDict?: string) {
  localStorage.setItem('hostport', login.hostport)
  localStorage.setItem('name', login.name)

  let client: Client | null = null
  game.isConnected = false

  // Timer label updater (updates every second)
  if (timerInterval) clearInterval(timerInterval)
  const timerStart = Date.now()
  function tickTimer() {
    const totalSec = Math.floor((Date.now() - timerStart) / 1000)
    const mm = String(Math.floor(totalSec / 60)).padStart(2, '0')
    const ss = String(totalSec % 60).padStart(2, '0')
    game.timerText = mm + ':' + ss
  }
  tickTimer()
  timerInterval = setInterval(tickTimer, 1000)

  function gotClue() {
    game.nclues += 1
    updateNextUnlockCount()
    checkAndUpdate()
  }

  function attemptReconnect() {
    game.nextUnlockText = 'RECONNECTING...'
    addedListeners = false
    connectToServer()
  }

  function connectToServer() {
    if (game.solo) {
      game.checkedLocations = []
      startEverything(puzzleDict!)
      game.started = true
      game.isConnected = true
      game.modeLabel = 'Solo'
      gotClue()
      return
    }

    login.buttonColor = 'orange'

    const hostport = localStorage.getItem('hostport') || ''
    const name = localStorage.getItem('name') || ''
    const password = login.password

    client = new Client()
    if (!addedListeners) {
      client.items.on('itemsReceived', receivedItemsListener)
      client.socket.on('connected', connectedListener)
      client.socket.on('disconnected', disconnectedListener)
      client.socket.on('roomUpdate', roomUpdateListener)
      client.messages.on('message', jsonListener)
      addedListeners = true
    }

    client
      .login(hostport, name, 'Nonograhmm', { password: password })
      .then(() => {
        console.log('Connected to the server')
      })
      .catch((error: unknown) => {
        console.log('Failed to connect', error)
        let txt = error && (error as Error).message ? (error as Error).message : String(error)
        if (game.started) {
          game.nextUnlockText = 'DISCONNECTED -> REFRESH'
          if (confirm(`Failed to reconnect: ${txt}\n\nWould you like to attempt to reconnect again?`)) {
            attemptReconnect()
          }
          return
        }
        if (txt.includes('InvalidGame')) {
          login.errorIsOldGame = true
          login.errorText = ''
          return
        } else {
          txt += '\nCommon remedies: refresh room and check login info.'
        }
        login.errorIsOldGame = false
        login.errorText = txt
        addedListeners = false
      })
  }

  const receivedItemsListener = (items: { toString(): string }[], index: number) => {
    newItems(items, index)
  }

  let lastIndex = 0
  function newItems(items: { toString(): string }[], index: number) {
    if (items && items.length) {
      if (index > lastIndex) {
        alert("Something strange happened, you should have received more items already... Let's reconnect...")
        console.log('Expected index:', lastIndex, 'but got:', index, items)
      }
      const receivedItems: [string, number, number][] = []
      for (let i = lastIndex - index; i < items.length; i++) {
        const item = items[i]!
        receivedItems.push([item.toString(), i, index])
      }
      openItems(receivedItems)
      lastIndex = index + items.length
    } else {
      console.log('No items received in this update...')
    }
  }

  function openItems(items: [string, number, number][]) {
    let gotAny = false
    for (const entry of items) {
      if (entry[0] == 'Nonograhmm clues') {
        gotClue()
        gotAny = true
      }
    }
    if (gotAny) {
      playDing()
    }
  }

  const connectedListener = async (packet: ConnectedPacket) => {
    const isReconnect = game.started
    const slotData = packet.slot_data as unknown as ConnectSlotData

    const puzzle = slotData.puzzle
    const apworld = slotData.apworld_version
    game.slot = packet.slot
    let addExtraClue = false
    if (apworld == '0.0.3') {
      alert('A new apworld is out. You will be redirected to an older version of the game that is compatible.')
      window.location.href = 'https://nonogram.netlify.app/'
      return
    }
    if (apworld == '0.1.0' || apworld == '0.1.1') {
      alert('A new apworld is out. You will be redirected to an older version of the game that is compatible.')
      window.location.href = 'https://nonograhmm011.netlify.app/'
      return
    }
    if (apworld == '0.2.0' || apworld == '0.2.1' || apworld == '0.2.2' || apworld == '0.2.3') {
      if (!localStorage.getItem('referredFrom02')) {
        alert(
          'A new apworld is out with more yaml options to tweak your game. But you can play this version here as well and you will see this message only once.',
        )
        localStorage.setItem('referredFrom02', 'true')
      }
    }
    if (apworld == '0.3.0') {
      if (!localStorage.getItem('referredFrom03')) {
        alert(
          'A new apworld is out! Your version has a slight logic error and the logic thought you had one more clue than you actually have. You can send yourself one clue to fix this :p',
        )
        localStorage.setItem('referredFrom03', 'true')
      }
      addExtraClue = true
    }

    const haveClues = slotData.enables_nonograhmm_hints
    if (haveClues === 0) {
      game.hasTips = false
    }

    game.showAllClues = false
    if (slotData.show_all_clues !== undefined) {
      game.showAllClues = slotData.show_all_clues == 1
    }

    game.modeLabel = 'AP'

    game.checkedLocations = packet.checked_locations || []
    game.missingLocations = packet.missing_locations || []
    if (!isReconnect) {
      startEverything(puzzle)
      game.started = true
    } else {
      updateNextUnlockCount()
    }

    game.isConnected = true

    const keys = [`NNH_${game.slot}`]
    const results = await client!.storage.fetch(keys, true)
    gotSaveData((results[`NNH_${game.slot}`] as [number, number[][]]) || null)

    await client!.storage.notify(keys, (_key: string, value: unknown) => {
      gotSaveData(value as [number, number[][]])
    })

    if (addExtraClue && !isReconnect) {
      gotClue()
    }
  }

  const disconnectedListener = () => {
    game.isConnected = false
    game.nextUnlockText = 'DISCONNECTED -> REFRESH'
    if (confirm('Disconnected from the server. Would you like to attempt to reconnect?')) {
      attemptReconnect()
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const roomUpdateListener = (packet: RoomUpdatePacket) => {
    for (const o of packet.checked_locations || []) {
      if (!game.checkedLocations.includes(o)) {
        game.checkedLocations.push(o)
      }
      if (game.missingLocations.includes(o)) {
        game.missingLocations.splice(game.missingLocations.indexOf(o), 1)
      }
      game.checkedLocations.sort((a, b) => a - b)
    }
    updateNextUnlockCount()
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function jsonListener(_text: string, nodes: any[]) {
    const popupNodes: PopupNode[] = []
    let isRelevant = false

    for (const node of nodes) {
      const n: PopupNode = { text: node.text }

      switch (node.type) {
        case 'entrance':
          n.color = '#6495ED'
          break
        case 'location':
          n.color = '#00FF7F'
          break
        case 'color':
          n.color = node.color
          break
        case 'player':
          n.bold = true
          if (node.player.slot === client!.players.self.slot) {
            n.color = '#EE00EE'
            isRelevant = true
          } else {
            n.color = '#FAFAD2'
          }
          n.text = node.player.alias
          n.title = 'Game: ' + node.player.game
          break
        case 'item': {
          n.bold = true
          const typeNumber = Number(node.item.progression) + 2 * Number(node.item.useful) + 4 * Number(node.item.trap)
          n.color = classAddColor[typeNumber]
          n.title = classAddDesc[typeNumber]
          break
        }
        default:
          break
      }
      popupNodes.push(n)
    }

    if (isRelevant) {
      queue.push({ id: popupId++, nodes: popupNodes })
      if (queue.length === 1) {
        showLogMessage()
      }
    }
  }

  function findAndDetermineChecks(prev: number, total: number) {
    for (let i = prev + 1; i <= total; i++) {
      sendCheck(67 + i)
      if (!game.checkedLocations.includes(67 + i)) {
        game.checkedLocations.push(67 + i)
      }
      if (game.missingLocations.includes(67 + i)) {
        game.missingLocations.splice(game.missingLocations.indexOf(67 + i), 1)
      }
    }
    updateNextUnlockCount()
  }

  function sendCheck(key: number) {
    if (game.isConnected) {
      if (game.solo) {
        if (!game.unlockKeys.includes(key - 67) || key <= 67) {
          return
        }
        gotClue()
        playDing()
        return
      }
      if (game.missingLocations.includes(key)) {
        client!.check(key)
      } else {
        console.log('Not sending check for ', key, " because it's not in missing locations:", game.missingLocations)
      }
    }
  }

  function sendGoal() {
    if (game.isConnected) {
      if (timerInterval) clearInterval(timerInterval)
      if (game.solo) {
        return
      }
      client!.goal()
    }
  }

  function saveBoard(puzzle: number[][]) {
    if (game.isConnected) {
      if (game.solo) {
        return
      }
      const puzzle2 = puzzle
      for (let i = 0; i < puzzle2.length; i++) {
        for (let j = 0; j < puzzle2[i]!.length; j++) {
          if (puzzle2[i]![j] == 0.5 || puzzle2[i]![j] == 0.6) {
            puzzle2[i]![j] = 0
          }
        }
      }
      if (game.nfilled > game.ncorrectServer) {
        const keyName = `NNH_${game.slot}`
        client!.storage
          .prepare(keyName, 0)
          .replace([game.nfilled, JSON.parse(JSON.stringify(puzzle2))])
          .commit()
        game.ncorrectServer = game.nfilled
      }
    }
  }

  hooks.findAndDetermineChecks = findAndDetermineChecks
  hooks.sendGoal = sendGoal
  hooks.saveBoard = saveBoard

  connectToServer()
}

/** Entry point for `?solo=...` urls: loads a random puzzle from the matching file and starts it. */
export function startSoloFromUrl() {
  game.solo = true
  game.soloParam = getUrlParameter('solo') // e.g. "5_5_0_3"

  const filename = `/solo_puzzles/P_${game.soloParam}.txt`

  fetch(filename)
    .then((res) => {
      if (!res.ok) throw new Error('Failed to fetch solo puzzle file')
      return res.text()
    })
    .then((text) => {
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
      if (!lines.length) throw new Error('No puzzles found in file')
      const choice = lines[Math.floor(Math.random() * lines.length)]!
      startAP(choice)
    })
    .catch((err) => {
      console.error('Error loading solo puzzle:', err)
    })
}

// keep the board referenced so tree-shaking never drops its side effects
void board
