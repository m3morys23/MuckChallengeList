// 화면에 나오는 글자. 언어마다 같은 이름의 문구가 있어야 합니다.
export const defaultLang = 'en';

export const languages = {
    en: 'English',
    ko: '한국어',
};

const messages = {
    en: {
        'nav.list': 'List',
        'nav.leaderboard': 'Leaderboard',
        'nav.roulette': 'Roulette',
        'nav.submit': 'Submit Record',
        'nav.discord': 'Discord',
        'nav.language': 'Language',
        'nav.chooseList': 'Choose a challenge list',
        'nav.toLight': 'Switch to light mode',
        'nav.toDark': 'Switch to dark mode',
        loading: 'Loading...',

        'level.creator': 'Creator',
        'level.creators': 'Creators',
        'level.verifier': 'Verifier',
        'level.selfVerified': 'Creator & Verifier',
        'level.publisher': 'Publisher',

        'list.legacy': 'Legacy',
        'list.levelError': 'Error ({file}.json)',
        'list.video': '{name} video',
        'list.noVideo': 'No video has been added yet',
        'list.points': 'Points',
        'list.password': 'Password',
        'list.records': 'Records',
        'list.legacyNote': 'This level is in the legacy list and no longer accepts new records.',
        'list.fullOnly': 'Only 100% completions are accepted.',
        'list.minimum': 'Records of {percent}% or higher are accepted.',
        'list.noRecords': 'No records yet.',
        'list.mobile': 'Mobile',
        'list.noLevels': 'There are no levels to show.',
        'list.editors': 'List Editors',
        'list.rules': 'Submission Requirements',
        'list.loadFailed': 'Failed to load the list. Please refresh in a moment.',
        'list.levelLoadFailed': 'Failed to load a level. ({file}.json)',
        'list.editorsFailed': 'Failed to load the list editors.',

        'board.incomplete': 'The leaderboard may be incorrect because these files could not be loaded: {files}',
        'board.empty': 'No records have been added yet.',
        'board.points': '{points} points',
        'board.verified': 'Verified ({count})',
        'board.completed': 'Completed ({count})',
        'board.progressed': 'In Progress ({count})',

        'roulette.about': 'Levels are picked at random. Beat your last percentage by at least 1% each time to move on to the next level. Based on the',
        'roulette.aboutLink': 'Extreme Demon Roulette by matcool',
        'roulette.aboutEnd': '.',
        'roulette.start': 'Start',
        'roulette.restart': 'Restart',
        'roulette.autosave': 'Your progress is saved automatically in this browser.',
        'roulette.file': 'Save or load as a file',
        'roulette.import': 'Import',
        'roulette.export': 'Export',
        'roulette.done': 'Done',
        'roulette.giveUp': 'Give up',
        'roulette.results': 'Results',
        'roulette.passed': 'Levels passed: {count}',
        'roulette.highest': 'Highest percentage: {percent}%',
        'roulette.showRemaining': 'Show remaining levels',
        'roulette.atLeast': 'At least {percent}%',
        'roulette.giveUpFirst': 'Give up the current run before starting a new one.',
        'roulette.listError': 'The roulette cannot start because the list has errors.',
        'roulette.empty': 'This list has no levels yet.',
        'roulette.badPercent': 'Please check the percentage.',
        'roulette.overwrite': 'This will overwrite your current roulette. Continue?',
        'roulette.badFile': 'This is not a roulette file.',
    },
    ko: {
        'nav.list': '리스트',
        'nav.leaderboard': '플레이어 순위',
        'nav.roulette': '룰렛',
        'nav.submit': '기록 제출',
        'nav.discord': '디스코드',
        'nav.language': '언어',
        'nav.chooseList': '챌린지리스트 선택',
        'nav.toLight': '밝은 화면으로 전환',
        'nav.toDark': '어두운 화면으로 전환',
        loading: '불러오는 중...',

        'level.creator': '제작',
        'level.creators': '제작',
        'level.verifier': '베리파이',
        'level.selfVerified': '제작·베리파이',
        'level.publisher': '업로드',

        'list.legacy': '레거시',
        'list.levelError': '오류 ({file}.json)',
        'list.video': '{name} 영상',
        'list.noVideo': '아직 등록된 영상이 없습니다',
        'list.points': '클리어 점수',
        'list.password': '비밀번호',
        'list.records': '기록',
        'list.legacyNote': '레거시 레벨이라 새 기록을 받지 않습니다.',
        'list.fullOnly': '완주(100%) 기록만 인정합니다.',
        'list.minimum': '{percent}% 이상부터 인정합니다.',
        'list.noRecords': '아직 기록이 없습니다.',
        'list.mobile': '모바일',
        'list.noLevels': '표시할 레벨이 없습니다.',
        'list.editors': '운영진',
        'list.rules': '기록 제출 규칙',
        'list.loadFailed': '리스트를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.',
        'list.levelLoadFailed': '레벨을 불러오지 못했습니다. ({file}.json)',
        'list.editorsFailed': '운영진 목록을 불러오지 못했습니다.',

        'board.incomplete': '다음 파일을 불러오지 못해 순위가 정확하지 않을 수 있습니다: {files}',
        'board.empty': '아직 등록된 기록이 없습니다.',
        'board.points': '{points}점',
        'board.verified': '베리파이 ({count})',
        'board.completed': '클리어 ({count})',
        'board.progressed': '진행 중 ({count})',

        'roulette.about': '레벨이 무작위로 나옵니다. 매번 직전보다 1% 이상 더 가면 다음 레벨로 넘어갑니다. 원작:',
        'roulette.aboutLink': 'matcool의 Extreme Demon Roulette',
        'roulette.aboutEnd': '',
        'roulette.start': '시작',
        'roulette.restart': '다시 시작',
        'roulette.autosave': '진행 상황은 이 브라우저에 자동 저장됩니다.',
        'roulette.file': '파일로 저장·불러오기',
        'roulette.import': '불러오기',
        'roulette.export': '내보내기',
        'roulette.done': '완료',
        'roulette.giveUp': '포기',
        'roulette.results': '결과',
        'roulette.passed': '통과한 레벨: {count}개',
        'roulette.highest': '최고 퍼센트: {percent}%',
        'roulette.showRemaining': '남은 레벨 보기',
        'roulette.atLeast': '{percent}% 이상',
        'roulette.giveUpFirst': '새로 시작하려면 먼저 포기를 눌러 주세요.',
        'roulette.listError': '리스트에 오류가 있어 룰렛을 시작할 수 없습니다.',
        'roulette.empty': '이 리스트에는 아직 레벨이 없습니다.',
        'roulette.badPercent': '퍼센트를 다시 확인해 주세요.',
        'roulette.overwrite': '진행 중인 룰렛을 덮어씁니다. 계속할까요?',
        'roulette.badFile': '룰렛 파일이 아닙니다.',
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
