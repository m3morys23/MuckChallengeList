import { config } from './config.js';
import { i18n, languages, t } from './i18n.js';
import List from './List.js';

const app = Vue.createApp({
    components: { List },
    data: () => ({
        config,
        i18n,
        languages,
        dark: localStorage.getItem('dark') === 'true',
    }),
    methods: {
        toggleDark() {
            this.dark = !this.dark;
            localStorage.setItem('dark', this.dark);
        },
    },
});

app.config.globalProperties.$t = t;
app.mount('#app');
