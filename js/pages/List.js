import { store } from "../main.js";
import { embed } from "../util.js";
import { score } from "../score.js";
import { config } from "../config.js";
import { fetchEditors, fetchList } from "../content.js";

import Spinner from "../components/Spinner.js";
import LevelAuthors from "../components/List/LevelAuthors.js";

const roleIconMap = {
    owner: "crown",
    admin: "user-gear",
    helper: "user-shield",
    dev: "code",
    trial: "user-lock",
};

export default {
    components: { Spinner, LevelAuthors },
    template: `
        <main v-if="loading">
            <Spinner></Spinner>
        </main>
        <main v-else class="page-list">
            <div class="list-container">
                <table class="list" v-if="list">
                    <tr v-for="([level, err], i) in list">
                        <td class="rank">
                            <p v-if="i + 1 <= config.listSize" class="type-label-lg">#{{ i + 1 }}</p>
                            <p v-else class="type-label-lg">레거시</p>
                        </td>
                        <td class="level" :class="{ 'active': selected == i, 'error': !level }">
                            <button @click="select(i)">
                                <span class="type-label-lg">{{ level?.name || \`오류 (\${err}.json)\` }}</span>
                            </button>
                        </td>
                    </tr>
                </table>
            </div>
            <div class="level-container" ref="detail">
                <div class="level" v-if="level">
                    <h1>{{ level.name }}</h1>
                    <p v-if="level.gameName !== level.name" class="muted">게임 내 이름: {{ level.gameName }}</p>
                    <LevelAuthors :author="level.author" :creators="level.creators" :verifier="level.verifier"></LevelAuthors>
                    <iframe v-if="video" class="video" id="videoframe" :src="video" :title="level.name + ' 영상'" allowfullscreen></iframe>
                    <div v-else class="video no-video"><p>아직 등록된 영상이 없습니다</p></div>
                    <ul class="stats">
                        <li>
                            <div class="type-title-sm">클리어 점수</div>
                            <p>{{ score(selected + 1, 100, level.percentToQualify) }}</p>
                        </li>
                        <li>
                            <div class="type-title-sm">ID</div>
                            <p>{{ level.id }}</p>
                        </li>
                        <li v-if="level.fps">
                            <div class="type-title-sm">FPS</div>
                            <p>{{ level.fps }}</p>
                        </li>
                        <li v-if="level.bypass">
                            <div class="type-title-sm">Bypass / CBF</div>
                            <p>{{ level.bypass }}</p>
                        </li>
                        <li v-if="level.password">
                            <div class="type-title-sm">비밀번호</div>
                            <p>{{ level.password }}</p>
                        </li>
                    </ul>
                    <h2>기록</h2>
                    <p v-if="selected + 1 > config.listSize">레거시 레벨이라 새 기록을 받지 않습니다.</p>
                    <p v-else-if="level.percentToQualify >= 100">완주(100%) 기록만 인정합니다.</p>
                    <p v-else><strong>{{ level.percentToQualify }}%</strong> 이상부터 인정합니다.</p>
                    <p v-if="level.records.length === 0" class="muted">아직 기록이 없습니다.</p>
                    <table class="records">
                        <tr v-for="record in level.records" class="record">
                            <td class="percent">
                                <p>{{ record.percent }}%</p>
                            </td>
                            <td class="user">
                                <a :href="record.link || null" target="_blank" class="type-label-lg">{{ record.user }}</a>
                            </td>
                            <td class="mobile">
                                <img v-if="record.mobile" :src="\`assets/phone-landscape\${store.dark ? '-dark' : ''}.svg\`" alt="모바일">
                            </td>
                            <td class="hz">
                                <p v-if="record.hz">{{ record.hz }}Hz</p>
                            </td>
                        </tr>
                    </table>
                </div>
                <div v-else class="level" style="height: 100%; justify-content: center; align-items: center;">
                    <p>표시할 레벨이 없습니다.</p>
                </div>
            </div>
            <div class="meta-container">
                <div class="meta">
                    <div class="errors" v-show="errors.length > 0">
                        <p class="error" v-for="error of errors">{{ error }}</p>
                    </div>
                    <div class="og">
                        <p class="type-label-md">사이트 레이아웃: <a href="https://tsl.pages.dev/" target="_blank">TheShittyList</a></p>
                    </div>
                    <template v-if="editors">
                        <h3>운영진</h3>
                        <ol class="editors">
                            <li v-for="editor in editors">
                                <img :src="\`assets/\${roleIconMap[editor.role]}\${store.dark ? '-dark' : ''}.svg\`" :alt="editor.role">
                                <a v-if="editor.link" class="type-label-lg link" target="_blank" :href="editor.link">{{ editor.name }}</a>
                                <p v-else>{{ editor.name }}</p>
                            </li>
                        </ol>
                    </template>
                    <h3>기록 제출 규칙</h3>
                    <div class="rules">
                        <p v-for="rule in config.rules">{{ rule }}</p>
                    </div>
                </div>
            </div>
        </main>
    `,
    data: () => ({
        list: [],
        editors: [],
        loading: true,
        selected: 0,
        errors: [],
        roleIconMap,
        store,
        config
    }),
    computed: {
        level() {
            return this.list?.[this.selected]?.[0];
        },
        video() {
            const url = this.level.verification;
            return url ? embed(url) : "";
        },
    },
    async mounted() {
        // Hide loading spinner
        this.list = await fetchList();
        this.editors = await fetchEditors();

        // Error handling
        if (!this.list) {
            this.errors = [
                "리스트를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.",
            ];
        } else {
            this.errors.push(
                ...this.list
                    .filter(([_, err]) => err)
                    .map(([_, err]) => {
                        return `레벨을 불러오지 못했습니다. (${err}.json)`;
                    })
            );
            if (!this.editors) {
                this.errors.push("운영진 목록을 불러오지 못했습니다.");
            }
        }

        this.loading = false;
    },
    methods: {
        embed,
        score,
        select(i) {
            this.selected = i;
            // 휴대폰에서는 상세 정보가 목록 아래에 있으므로 그쪽으로 이동
            if (window.matchMedia("(max-width: 900px)").matches) {
                this.$refs.detail.scrollIntoView({ behavior: "smooth" });
            }
        },
    },
};
