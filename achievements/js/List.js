import { config } from './config.js';
import { i18n } from './i18n.js';

/**
 * 데이터 주소. 앞에서부터 시도합니다.
 * 1. GitHub: 관리 창이 고치는 최신 데이터
 * 2. 사이트에 함께 올린 사본: GitHub에 접속할 수 없을 때만 사용
 */
const SOURCES = [
    'https://raw.githubusercontent.com/m3morys23/MuckChallengeList/main/achievements/data/list.json',
    'data/list.json',
];

const ICONS = {
    owner: 'crown',
    admin: 'user-gear',
    helper: 'user-shield',
    dev: 'code',
    trial: 'user-lock',
};

async function fetchPlayers() {
    for (const url of SOURCES) {
        try {
            const response = await fetch(url, { cache: 'no-cache' });
            if (response.ok) {
                return (await response.json()).players;
            }
        } catch {
            // 다음 주소를 시도
        }
    }
    return null;
}

export default {
    props: { dark: Boolean },
    template: `
        <main v-if="loading">
            <p class="spinner">{{ $t('loading') }}</p>
        </main>
        <main v-else class="page-list">
            <div class="list-container">
                <table class="list">
                    <tr v-for="(entry, i) in players">
                        <td class="rank">
                            <p class="type-label-lg">#{{ i + 1 }}</p>
                        </td>
                        <td class="level" :class="{ active: selected === i }">
                            <button @click="select(i)">
                                <span class="type-label-lg">{{ entry.player }}</span>
                                <span class="hardest">{{ entry.level }}</span>
                            </button>
                        </td>
                    </tr>
                </table>
            </div>
            <div class="level-container" ref="detail">
                <div v-if="current" class="level">
                    <h1>{{ current.player }}</h1>
                    <div class="level-authors">
                        <div class="type-title-sm">{{ $t('list.hardest') }}</div>
                        <p class="type-body">{{ current.level }}</p>
                        <template v-if="current.creators.length">
                            <div class="type-title-sm">{{ $t(current.creators.length > 1 ? 'list.creators' : 'list.creator') }}</div>
                            <p class="type-body">{{ current.creators.join(', ') }}</p>
                        </template>
                    </div>
                    <iframe v-if="current.video" class="video" :src="video" :title="$t('list.video', current)" allowfullscreen></iframe>
                    <div v-else class="video no-video"><p>{{ $t('list.noVideo') }}</p></div>
                    <ul v-if="stats.length" class="stats">
                        <li v-for="[title, value] in stats">
                            <div class="type-title-sm">{{ title }}</div>
                            <p>{{ value }}</p>
                        </li>
                    </ul>
                </div>
                <div v-else class="level no-players">
                    <p>{{ $t(players ? 'list.empty' : 'list.loadFailed') }}</p>
                </div>
            </div>
            <div class="meta-container">
                <div class="meta">
                    <h3>{{ $t('list.editors') }}</h3>
                    <ol class="editors">
                        <li v-for="editor in config.editors">
                            <img :src="icon(editor.role)" :alt="editor.role">
                            <p>{{ editor.name }}</p>
                        </li>
                    </ol>
                    <h3>{{ $t('list.rules') }}</h3>
                    <div class="rules">
                        <p v-for="rule in config.rules[i18n.lang]">{{ rule }}</p>
                    </div>
                    <p class="credit">Template: <a href="https://tsl.pages.dev/" target="_blank">TheShittyList</a></p>
                </div>
            </div>
        </main>
    `,
    data: () => ({ config, i18n, players: null, loading: true, selected: 0 }),
    computed: {
        current() {
            return this.players?.[this.selected];
        },
        video() {
            const id = new URL(this.current.video).searchParams.get('v');
            return `https://www.youtube.com/embed/${id}`;
        },
        stats() {
            const { id, fps, bypass } = this.current;
            return [['ID', id], ['FPS', fps], ['Bypass / CBF', bypass]].filter(([, value]) => value);
        },
    },
    async mounted() {
        this.players = await fetchPlayers();
        this.loading = false;
    },
    methods: {
        icon(role) {
            return `assets/${ICONS[role]}${this.dark ? '-dark' : ''}.svg`;
        },
        select(i) {
            this.selected = i;
            // 휴대폰에서는 상세 정보가 목록 아래에 있으므로 그쪽으로 이동
            if (window.matchMedia('(max-width: 900px)').matches) {
                this.$refs.detail.scrollIntoView({ behavior: 'smooth' });
            }
        },
    },
};
