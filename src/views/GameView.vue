<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import GameBoard from '../components/GameBoard.vue'
import { board, checkAndUpdate, setMode } from '../game/board'
import { initLoginFromUrl, startAP, startSoloFromUrl } from '../game/ap'
import { game, getUrlParameter, login } from '../game/store'

const router = useRouter()
const swapped = ref(false)

const barDisplay = computed(() => (game.started ? 'flex' : 'none'))

function toggleFullscreen() {
  const doc = document as Document & {
    webkitFullscreenElement?: Element
    webkitExitFullscreen?: () => void
  }
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void }
  if (!document.fullscreenElement) {
    if (el.requestFullscreen) {
      el.requestFullscreen()
    } else if (el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen() // Safari
    }
  } else {
    if (document.exitFullscreen) {
      document.exitFullscreen()
    } else if (doc.webkitExitFullscreen) {
      doc.webkitExitFullscreen() // Safari
    }
  }
}

function onLogin() {
  startAP()
}

function onAlertVolume() {
  localStorage.setItem('alertVolume', String(login.alertVolume))
}

function onMessageDuration() {
  localStorage.setItem('messageDuration', String(login.messageDuration))
}

onMounted(() => {
  initLoginFromUrl()

  if (getUrlParameter('go') == 'LS') {
    startAP()
  }

  if (getUrlParameter('solo')) {
    startSoloFromUrl()
  }
})
</script>

<template>
  <div class="game-root">
    <!-- Left vertical bar: input modes -->
    <div class="left-bar" id="leftBar" :style="{ display: barDisplay, order: swapped ? 3 : 1 }">
      <button
        id="modeFill"
        class="black"
        :class="{ seld: board.drawAction === 'black' }"
        title="Fill black"
        @click="setMode('black')"
      >
        ⚫
      </button>
      <button
        id="modeMark"
        class="white"
        :class="{ seld: board.drawAction === 'white' }"
        title="Mark white"
        @click="setMode('white')"
      >
        ⚪
      </button>
      <button
        id="modeMouse"
        class="mouse"
        :class="{ seld: board.drawAction === 'mouse' }"
        title="Mouse mode"
        @click="setMode('mouse')"
      >
        🖱️
      </button>
      <button id="modeCross" :class="{ seld: board.drawAction === 'cross' }" title="Mark" @click="setMode('cross')">
        ✏️
      </button>
      <button id="switchUI" title="Switch UI" @click.prevent="swapped = !swapped">↔️</button>
      <button id="fullScreen" title="Full Screen" @click.prevent="toggleFullscreen">⛶</button>
      <button id="modeTip" title="Hint" :style="{ display: game.hasTips ? '' : 'none' }" @click="checkAndUpdate(true)">
        💡
      </button>
    </div>

    <!-- Main game area -->
    <div class="main" id="mainArea" :style="{ display: barDisplay, order: 2 }">
      <GameBoard v-if="game.started" />
    </div>

    <!-- Right vertical options bar -->
    <div class="right-bar" id="rightBar" :style="{ display: barDisplay, order: swapped ? 1 : 3 }"></div>

    <div class="bottom-bar" id="bottomBar" :style="{ display: barDisplay }">
      <div class="legend">
        Timer: <span id="timerLabel">{{ game.timerText }}</span>
      </div>
      <div class="legend">
        Puzzle: <span id="labelMode">{{ game.modeLabel }}</span>
      </div>
      <div class="legend">
        Filled in: <span id="filledCount">{{ game.filledText }}</span>
      </div>
      <div class="legend">
        Next unlock: <span id="nextUnlockCount">{{ game.nextUnlockText }}</span>
      </div>
      <div class="legend">
        In logic: <span id="inLogicCount">{{ game.inLogicText }}</span>
      </div>
    </div>

    <!-- Login screen -->
    <div v-show="!game.started && !game.solo" class="login-container" id="login-container">
      <div class="login-form">
        <h2 class="login-heading">Nonograhmm 🤔❓</h2>

        <br />
        <div>
          <fieldset>
            <legend style="padding: 0 6px; font-weight: bold">Play solo:</legend>
            <div style="display: flex; gap: 8px">
              <button
                type="button"
                id="soloPlay"
                class="login-submit"
                title="Play solo"
                style="background-color: rgb(53, 163, 163)"
                @click="router.push('/solo')"
              >
                Solo play
              </button>
            </div>
          </fieldset>
          <br />
          <fieldset>
            <legend style="padding: 0 6px; font-weight: bold">Archipelago</legend>
            <div>
              <label for="hostport" class="login-label">Host and Port</label>
              <input
                type="text"
                id="hostport"
                name="hostport"
                class="login-input"
                placeholder="Example: archipelago.gg:38281"
                v-model="login.hostport"
              />
              <label for="name" class="login-label">Player Name</label>
              <input
                type="text"
                id="name"
                name="name"
                class="login-input"
                placeholder="Example: Yachty"
                v-model="login.name"
                @keypress.enter.prevent="onLogin"
              />
              <label for="password" class="login-label">Password</label>
              <input
                type="password"
                id="password"
                name="password"
                class="login-input"
                placeholder="Leave blank if no password"
                v-model="login.password"
              />
              <input
                type="submit"
                value="Login"
                id="loginbutton"
                class="login-submit"
                :style="login.buttonColor ? { backgroundColor: login.buttonColor } : {}"
                @click="onLogin"
              />
              <label id="error-label" class="login-label" style="color: red">
                <template v-if="login.errorIsOldGame">
                  Game is incorrect. Playing an older version? Please move to
                  <a href="https://nonogram-ap.netlify.app/" style="color: #ffffff; text-decoration: underline"
                    >https://nonogram-ap.netlify.app/</a
                  >
                </template>
                <template v-else>{{ login.errorText }}</template>
              </label>
            </div>
          </fieldset>
        </div>

        <div style="margin-top: 12px">
          <label for="alertVolume" class="login-label">Alert Volume</label>
          <input
            type="range"
            id="alertVolume"
            name="alertVolume"
            min="0"
            max="0.5"
            step="0.01"
            v-model.number="login.alertVolume"
            @input="onAlertVolume"
          />
          <label for="messageDuration" class="login-label">Item message duration (0-10 seconds)</label>
          <input
            type="range"
            id="messageDuration"
            name="messageDuration"
            min="0"
            max="10"
            step="0.5"
            v-model.number="login.messageDuration"
            @input="onMessageDuration"
          />
        </div>

        <div style="font-size: 6px; color: #888; margin-top: 8px">
          b1.ogg by Pellepyb -- https://freesound.org/s/431671/ -- License: Creative Commons 0 Ringing bell -
          happy.wav by domrodrig -- https://freesound.org/s/116779/ -- License: Creative Commons 0
        </div>
      </div>
    </div>

    <!-- Temporary item message popups -->
    <div v-if="game.popups.length" id="temporaryPopup" class="temporary-popup">
      <div v-for="popup in game.popups" :key="popup.id" class="popup-message">
        <span
          v-for="(node, i) in popup.nodes"
          :key="i"
          :title="node.title"
          :style="{ color: node.color, fontWeight: node.bold ? 'bold' : undefined }"
          >{{ node.text }}</span
        >
      </div>
    </div>
  </div>
</template>

<style scoped>
.game-root {
  --panel: #0f1518;
  --muted: #9aa9b2;
  display: flex;
  flex-direction: row;
  align-items: stretch;
  gap: 0;
  height: 100vh;
  overflow: hidden;
  font-family: Inter, ui-sans-serif, system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial;
  background: linear-gradient(180deg, #041018 0%, #071014 100%);
  color: var(--muted);
}

/* Left bar: big vertical mode buttons */
.left-bar {
  width: 10%;
  background: #0c1114;
  display: none;
  flex-direction: column;
  align-items: stretch;
  height: 95vh;
  box-shadow: inset -1px 0 0 rgba(255, 255, 255, 0.02);
}

.left-bar button {
  flex: 1;
  border: none;
  margin: 0;
  padding: 0;
  color: var(--muted);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.02);
  user-select: none;
  background: rgba(255, 255, 255, 0.151);
  font-size: calc(min(5vw, 5vh));
}

.left-bar button.seld {
  background: rgba(255, 255, 255, 0.326);
}

/* Right-side narrow options bar */
.right-bar {
  width: 0%;
  background: #0f1518;
  display: none;
  flex-direction: column;
  align-items: stretch;
  height: 95vh;
  box-shadow: inset 1px 0 0 rgba(255, 255, 255, 0.02);
}

.bottom-bar {
  position: fixed;
  left: 0;
  bottom: 0;
  width: 100%;
  height: 5vh;
  display: none;
  align-items: center;
  justify-content: space-around;
  background: var(--panel);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.02);
  z-index: 9999;
}

/* Main area (game) */
.main {
  flex: 1;
  display: none;
  align-items: stretch;
  justify-content: center;
  height: 95vh;
  overflow: auto;
  margin: 0;
  padding: 0;
}

.legend {
  color: #ffffff;
  font-size: calc(min(3vh, 3vw));
}

.login-container {
  position: fixed;
  inset: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 100%;
  z-index: 9999;
}

.login-form {
  background-color: #1f1f1f;
  border-radius: 5px;
  padding: 20px;
  width: 300px;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
  display: flex;
  flex-direction: column;
  align-items: stretch;
}

.login-heading {
  margin-bottom: 20px;
  color: #ffffff;
  font-size: 30px;
}

.login-label {
  display: block;
  color: #ffffff;
  margin-bottom: 5px;
}

.login-input {
  width: 100%;
  padding: 10px;
  margin-bottom: 10px;
  border: 1px solid #ccc;
  border-radius: 4px;
  box-sizing: border-box;
  background-color: #333333;
  color: #ffffff;
}

.login-submit {
  width: 100%;
  background-color: #4caf50;
  color: white;
  padding: 10px 0;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  margin-top: 10px;
}

.login-submit:hover {
  background-color: #45a049;
}

.temporary-popup {
  position: fixed;
  bottom: 0;
  left: 0;
  transform: translateX(0%);
  z-index: 9999;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  pointer-events: none;
}

.popup-message {
  background: rgba(0, 0, 0, 0.85);
  color: #fff;
  padding: 6px 2px;
  margin-top: 0;
  border-radius: 6px;
  max-width: 80vw;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
  pointer-events: auto;
  font-size: calc(min(3vh, 3vw));
}
</style>
