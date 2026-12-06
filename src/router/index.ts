import { createRouter, createWebHistory } from 'vue-router'
import GameView from '../views/GameView.vue'
import SoloCollectionView from '../views/SoloCollectionView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'game', component: GameView },
    { path: '/solo', name: 'solo', component: SoloCollectionView },
    { path: '/solo_collection.html', redirect: '/solo' },
  ],
})

export default router
