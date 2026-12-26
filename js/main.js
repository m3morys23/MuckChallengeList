import routes from './routes.js';
import { config } from './config.js';
import { i18n, languages, t } from './i18n.js';

export const store = Vue.reactive({
    dark: JSON.parse(localStorage.getItem('dark')) || false,
    toggleDark() {
        this.dark = !this.dark;
        localStorage.setItem('dark', JSON.stringify(this.dark));
    },
});

const app = Vue.createApp({
    data: () => ({ store, config, i18n, languages }),
});
const router = VueRouter.createRouter({
    history: VueRouter.createWebHashHistory(),
    routes,
});

document.title = config.name;

app.config.globalProperties.$t = t;
app.use(router);

app.mount('#app');
