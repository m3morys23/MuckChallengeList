import { config } from './config.js';
import List from './pages/List.js';
import Leaderboard from './pages/Leaderboard.js';
import Roulette from './pages/Roulette.js';

// 첫 번째 리스트는 주소에 이름이 없고(#/), 나머지는 붙습니다(#/spam, #/spam/leaderboard)
const ids = config.lists.map((list) => list.id).filter(Boolean);
const prefix = ids.length ? `/:list(${ids.join('|')})?` : '';

export default [
    { name: 'list', path: prefix || '/', component: List },
    { name: 'leaderboard', path: `${prefix}/leaderboard`, component: Leaderboard },
    { name: 'roulette', path: `${prefix}/roulette`, component: Roulette },
];
