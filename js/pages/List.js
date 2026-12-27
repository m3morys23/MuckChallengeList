import { store } from "../main.js";
import { embed } from "../util.js";
import { score } from "../score.js";
import { config, findList } from "../config.js";
import { i18n } from "../i18n.js";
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
                            <p v-else class="type-label-lg">{{ $t('list.legacy') }}</p>
                        </td>
                        <td class="level" :class="{ 'active': selected == i, 'error': !level }">
                            <button @click="select(i)">
                                <span class="type-label-lg">{{ level?.name || $t('list.levelError', { file: err }) }}</span>
                            </button>
                        </td>
                    </tr>
                </table>
            </div>
            <div class="level-container" ref="detail">
                <div class="level" v-if="level">
                    <h1>{{ level.name }}</h1>
                    <LevelAuthors :author="level.author" :creators="level.creators" :verifier="level.verifier"></LevelAuthors>
                    <iframe v-if="video" class="video" id="videoframe" :src="video" :title="$t('list.video', { name: level.name })" allowfullscreen></iframe>
                    <div v-else class="video no-video"><p>{{ $t('list.noVideo') }}</p></div>
                    <ul class="stats">
                        <li>
                            <div class="type-title-sm">{{ $t('list.points') }}</div>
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
                            <div class="type-title-sm">{{ $t('list.password') }}</div>
                            <p>{{ level.password }}</p>
                        </li>
                    </ul>
                    <h2>{{ $t('list.records') }}</h2>
                    <p v-if="selected + 1 > config.listSize">{{ $t('list.legacyNote') }}</p>
                    <p v-else-if="level.percentToQualify >= 100">{{ $t('list.fullOnly') }}</p>
                    <p v-else>{{ $t('list.minimum', { percent: level.percentToQualify }) }}</p>
                    <p v-if="level.records.length === 0" class="muted">{{ $t('list.noRecords') }}</p>
                    <table class="records">
                        <tr v-for="record in level.records" class="record">
                            <td class="percent">
                                <p>{{ record.percent }}%</p>
                            </td>
                            <td class="user">
                                <a :href="record.link || null" target="_blank" class="type-label-lg">{{ record.user }}</a>
                            </td>
                            <td class="mobile">
                                <img v-if="record.mobile" :src="\`assets/phone-landscape\${store.dark ? '-dark' : ''}.svg\`" :alt="$t('list.mobile')">
                            </td>
                            <td class="hz">
                                <p v-if="record.hz">{{ record.hz }}Hz</p>
                            </td>
                        </tr>
                    </table>
                </div>
                <div v-else class="level" style="height: 100%; justify-content: center; align-items: center;">
                    <p>{{ $t('list.noLevels') }}</p>
                </div>
            </div>
            <div class="meta-container">
                <div class="meta">
                    <div class="errors" v-show="errors.length > 0">
                        <p class="error" v-for="error of errors">{{ $t(...error) }}</p>
                    </div>
                    <template v-if="editors">
                        <h3>{{ $t('list.editors') }}</h3>
                        <ol class="editors">
                            <li v-for="editor in editors">
                                <img :src="\`assets/\${roleIconMap[editor.role]}\${store.dark ? '-dark' : ''}.svg\`" :alt="editor.role">
                                <a v-if="editor.link" class="type-label-lg link" target="_blank" :href="editor.link">{{ editor.name }}</a>
                                <p v-else>{{ editor.name }}</p>
                            </li>
                        </ol>
                    </template>
                    <h3>{{ $t('list.rules') }}</h3>
                    <div class="rules">
                        <p v-for="rule in config.rules[i18n.lang]">{{ rule }}</p>
                    </div>
                    <p class="credit">Template: <a href="https://tsl.pages.dev/" target="_blank">TheShittyList</a></p>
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
        config,
        i18n,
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
        this.list = await fetchList(findList(this.$route.params.list));
        this.editors = await fetchEditors();

        // Error handling
        if (!this.list) {
            this.errors = [
                ["list.loadFailed"],
            ];
        } else {
            this.errors.push(
                ...this.list
                    .filter(([_, err]) => err)
                    .map(([_, err]) => {
                        return ["list.levelLoadFailed", { file: err }];
                    })
            );
            if (!this.editors) {
                this.errors.push(["list.editorsFailed"]);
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
