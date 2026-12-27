import routes from './routes.js';
import { config, findList } from './config.js';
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
    computed: {
        list() {
            return findList(this.$route.params.list);
        },
    },
    methods: {
        /** 화면의 주소. 첫 번째 리스트는 이름이 붙지 않습니다. */
        page(name, id = this.list.id) {
            return (id && `/${id}`) + (name === 'list' ? '' : `/${name}`) || '/';
        },
        /** 같은 화면을 다른 리스트로 바꿔 보여 줍니다. */
        pickList(id) {
            this.$router.push(this.page(this.$route.name ?? 'list', id));
        },
    },
});
const router = VueRouter.createRouter({
    history: VueRouter.createWebHashHistory(),
    routes,
});

router.afterEach((to) => {
    document.title = findList(to.params.list).name;
});

app.config.globalProperties.$t = t;
app.use(router);

// 주소를 읽은 뒤에 보여 줘야 다른 리스트의 이름이 잠깐 나오지 않는다
router.isReady().then(() => app.mount('#app'));
