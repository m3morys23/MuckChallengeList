// 사이트 설정은 이 파일만 고치면 됩니다.
export const config = {
    name: 'Muck Achievements',

    // 링크. 비워 두면('') 버튼이 숨겨집니다.
    submitUrl: '', // 하디스트 제출용 구글 폼 주소
    discordUrl: '', // 디스코드 초대 주소

    // 운영진. role: owner, admin, helper, dev, trial 중 하나 (아이콘이 달라집니다)
    editors: [
        { role: 'owner', name: 'rxLChe' },
        { role: 'owner', name: 'muck' },
    ],

    // 오른쪽에 표시되는 제출 규칙. 고칠 때는 영어(en)와 한국어(ko)를 함께 고치세요.
    rules: {
        en: [
            'Each player is listed once, with the hardest level they have completed 100%.',
            'The completion must be legitimate, without hacks or cheats.',
            'The video must include the original game audio or click sounds.',
            'The video must run without cuts from the death on the previous attempt to the completion screen. First-attempt completions are exempt.',
            'Completions that use secret ways, bug routes or easier versions are not accepted.',
        ],
        ko: [
            '한 사람당 100% 클리어한 레벨 중 가장 어려운 것 하나만 올라갑니다.',
            '핵이나 치트 없이 직접 클리어해야 합니다.',
            '영상에 원본 소리나 클릭 소리가 들어 있어야 합니다.',
            '클리어 직전 시도의 사망 장면부터 완주 화면까지 끊김 없이 보여야 합니다. 첫 시도 클리어는 예외입니다.',
            '비밀 길이나 버그 루트, 쉬운 버전으로 깬 기록은 인정하지 않습니다.',
        ],
    },
};
