// 화면에 나오는 글자. 언어마다 같은 이름의 문구가 있어야 합니다.
export const defaultLang = 'en';

export const languages = {
    en: 'English',
    ko: '한국어',
};

const messages = {
    en: {
        'nav.list': 'List',
        'nav.submit': 'Submit Hardest',
        'nav.discord': 'Discord',
        'nav.language': 'Language',
        'nav.toLight': 'Switch to light mode',
        'nav.toDark': 'Switch to dark mode',
        loading: 'Loading...',

        'list.hardest': 'Hardest',
        'list.creator': 'Creator',
        'list.creators': 'Creators',
        'list.video': '{player} - {level} video',
        'list.noVideo': 'No video has been added yet',
        'list.empty': 'No players have been added yet.',
        'list.editors': 'List Editors',
        'list.rules': 'Submission Requirements',
        'list.loadFailed': 'Failed to load the list. Please refresh in a moment.',
    },
    ko: {
        'nav.list': '리스트',
        'nav.submit': '하디스트 제출',
        'nav.discord': '디스코드',
        'nav.language': '언어',
        'nav.toLight': '밝은 화면으로 전환',
        'nav.toDark': '어두운 화면으로 전환',
        loading: '불러오는 중...',

        'list.hardest': '하디스트',
        'list.creator': '제작',
        'list.creators': '제작',
        'list.video': '{player} - {level} 영상',
        'list.noVideo': '아직 등록된 영상이 없습니다',
        'list.empty': '아직 등록된 플레이어가 없습니다.',
        'list.editors': '운영진',
        'list.rules': '제출 규칙',
        'list.loadFailed': '리스트를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.',
    },
};

function savedLang() {
    try {
        const saved = localStorage.getItem('lang');
        return Object.hasOwn(languages, saved) ? saved : defaultLang;
    } catch {
        return defaultLang;
    }
}

export const i18n = Vue.reactive({
    lang: savedLang(),
    setLang(lang) {
        this.lang = lang;
        document.documentElement.lang = lang;
        try {
            localStorage.setItem('lang', lang);
        } catch {
            // 저장할 수 없는 브라우저에서는 이번 방문에만 적용
        }
    },
});
document.documentElement.lang = i18n.lang;

/** 지금 언어의 문구를 돌려줍니다. {이름} 자리는 params 값으로 바꿉니다. */
export function t(key, params = {}) {
    const text = messages[i18n.lang][key] ?? messages[defaultLang][key] ?? key;
    return text.replace(/\{(\w+)\}/g, (_, name) => params[name] ?? '');
}
