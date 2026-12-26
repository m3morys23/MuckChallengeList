// 사이트 설정은 이 파일만 고치면 됩니다.
export const config = {
    // 사이트 이름 (왼쪽 위와 브라우저 탭에 표시)
    name: 'Muck Challenge List',

    // 링크. 비워 두면('') 버튼이 숨겨집니다.
    submitUrl: '', // 기록 제출용 구글 폼 주소
    discordUrl: '', // 디스코드 초대 주소

    // 이 순위까지 점수를 받습니다. 그 아래는 "Legacy(레거시)"로 표시됩니다.
    listSize: 50,

    // 1위 점수와 마지막 순위 점수. 사이 순위는 자동으로 계산됩니다.
    topScore: 200,
    bottomScore: 10,

    // 오른쪽에 표시되는 기록 제출 규칙. 고칠 때는 영어(en)와 한국어(ko)를 함께 고치세요.
    rules: {
        en: [
            'Records must be achieved legitimately, without hacks or cheats.',
            'Play the original level with the ID shown on the list. Please check the ID before you submit.',
            'The video must include the original game audio or click sounds.',
            'The video must run without cuts from the death on the previous attempt to the completion screen. First-attempt completions are exempt.',
            'Records that use secret ways, bug routes or easier versions are not accepted.',
            'Levels that have moved to the legacy list no longer accept new records.',
        ],
        ko: [
            '핵이나 치트 없이 직접 달성한 기록이어야 합니다.',
            '리스트에 적힌 ID의 원본 레벨에서 달성해야 합니다. 제출 전에 ID를 확인해 주세요.',
            '영상에 원본 소리나 클릭 소리가 들어 있어야 합니다.',
            '클리어 직전 시도의 사망 장면부터 완주 화면까지 끊김 없이 보여야 합니다. 첫 시도 클리어는 예외입니다.',
            '비밀 길이나 버그 루트, 쉬운 버전으로 깬 기록은 인정하지 않습니다.',
            '레거시로 내려간 레벨은 새 기록을 받지 않습니다.',
        ],
    },
};
