// 양식 읽기와 순위 계산. tools/add_level.pyw 와 같은 규칙을 씁니다.

export const TEMPLATE = [
    'level name', 'creator', 'publisher', 'verifier', 'FPS',
    'Bypass and CBF', 'ID', 'video', 'name on list', 'placement',
].map((key) => `${key}: `).join('\n');

const KEYS = {
    'level name': 'name',
    creator: 'creator',
    creators: 'creator',
    publisher: 'publisher',
    verifier: 'verifier',
    fps: 'fps',
    'bypass and cbf': 'bypass',
    id: 'id',
    video: 'video',
    'name on list': 'listName',
    placement: 'placement',
};

/** 화면에 그대로 보여줄 오류 */
export class UserError extends Error {}

export function parseForms(text) {
    const forms = [];
    let current = null;
    let last = null;
    for (const line of text.replaceAll('\ufeff', '').split(/\r?\n/)) {
        const colon = line.indexOf(':');
        const label = line
            .slice(0, Math.max(colon, 0))
            .replace(/^[\s*_`>-]+|[\s*_`>-]+$/g, '')
            .replace(/\s+/g, ' ')
            .toLowerCase();
        const key = Object.hasOwn(KEYS, label) ? KEYS[label] : null;
        if (key === 'name') {
            current = {};
            forms.push(current);
        }
        if (key) {
            if (!current) {
                throw new UserError('양식은 "level name:"으로 시작해야 합니다.');
            }
            current[key] = line.slice(colon + 1).replace(/^[\s*`]+|[\s*`]+$/g, '');
            last = key;
        } else if (line.trim() && current && !current[last]) {
            current[last] = line.trim(); // 값을 다음 줄에 적은 경우
        } else if (line.trim()) {
            throw new UserError(`읽을 수 없는 줄이 있습니다: ${line.trim()}`);
        }
    }
    if (!forms.length) {
        throw new UserError('양식이 비어 있습니다.');
    }
    return forms.map(checkForm);
}

function need(form, key, title) {
    if (!form[key]) {
        throw new UserError(`${form.name || '(이름 없음)'}: ${title} 칸을 채워 주세요.`);
    }
    return form[key];
}

function checkForm(form) {
    const level = checkLevel(form);
    const placement = Number(need(form, 'placement', 'placement').match(/^#?\s*([0-9]+)\s*위?$/)?.[1]);
    if (!(placement >= 1)) {
        throw new UserError(`${level.name}: placement는 1, 2, 3 같은 숫자로 적어 주세요.`);
    }
    return { placement, level: { ...level, percentToQualify: 100 } };
}

/** 적은 내용을 확인하고 저장할 모양으로 바꿉니다. titles는 오류에 보여 줄 칸 이름입니다. */
function checkLevel(form, titles = { name: 'level name', verifier: 'verifier', creator: 'creator', publisher: 'publisher' }) {
    const name = need(form, 'name', titles.name);
    const verifier = need(form, 'verifier', titles.verifier);
    const id = need(form, 'id', 'ID').replace(/[\s,]/g, '');
    if (!/^[0-9]{1,15}$/.test(id)) {
        throw new UserError(`${name}: ID는 숫자만 적어 주세요.`);
    }
    const creators = (form.creator || '').split(',').map((c) => c.trim()).filter(Boolean);
    const publisher = form.publisher || creators[0];
    if (!publisher) {
        throw new UserError(`${name}: ${titles.creator}, ${titles.publisher} 중 하나는 채워 주세요.`);
    }

    return {
        id: Number(id),
        name,
        listName: form.listName || verifier, // 플레이어 순위에 표시할 이름
        author: publisher,
        creators: creators.length ? creators : [publisher],
        verifier,
        verification: youtubeUrl(form.video || '', name),
        fps: form.fps || '',
        bypass: form.bypass || '',
    };
}

export function youtubeUrl(text, label) {
    const value = text.replace(/^[\s<]+|[\s>]+$/g, '');
    if (!value) {
        return '';
    }
    let video = '';
    try {
        const url = new URL(value.includes('://') ? value : `https://${value}`);
        if (url.hostname === 'youtu.be') {
            video = url.pathname.split('/')[1];
        } else if (/(^|\.)youtube\.com$/.test(url.hostname)) {
            video =
                url.searchParams.get('v') ||
                url.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/)?.[1];
        }
    } catch {
        // 아래에서 오류로 처리
    }
    if (!/^[\w-]{11}$/.test(video || '')) {
        throw new UserError(`${label}: video에는 유튜브 영상 주소를 적어 주세요.`);
    }
    return `https://www.youtube.com/watch?v=${video}`;
}

/** 같은 ID가 있으면 내용을 고치고 위치를 옮깁니다. 기록은 유지됩니다. */
export function insertLevel(levels, placement, level) {
    const oldIndex = levels.findIndex((l) => l.id === level.id);
    const old = levels[oldIndex];
    const next = levels.filter((l) => l !== old);
    const index = Math.min(placement, next.length + 1) - 1;
    next.splice(index, 0, {
        ...(old ?? { path: `id_${level.id}`, password: '', records: [] }),
        ...level,
    });
    return { levels: next, rank: index + 1, before: old ? oldIndex + 1 : null };
}

/** 레벨 수정 화면의 칸 이름 */
export const EDIT_TITLES = {
    name: '레벨 이름',
    creator: '제작자',
    publisher: '퍼블리셔',
    verifier: '베리파이어',
    listName: '순위 표시 이름',
    id: 'ID',
    video: '영상',
    fps: 'FPS',
    bypass: 'Bypass / CBF',
    password: '비밀번호',
};

/** 저장된 레벨을 수정 화면에 보여 줄 글자로 바꿉니다. */
export function levelToForm(level) {
    return {
        name: level.name,
        creator: (level.creators.length ? level.creators : [level.author]).join(', '),
        publisher: level.author,
        verifier: level.verifier,
        listName: level.listName || level.verifier,
        id: String(level.id),
        video: level.verification ?? '',
        fps: String(level.fps ?? ''),
        bypass: String(level.bypass ?? ''),
        password: String(level.password ?? ''),
    };
}

/** 레벨 정보를 고칩니다. 순위와 기록은 그대로 둡니다. */
export function editLevel(levels, old, input) {
    const form = Object.fromEntries(Object.entries(input).map(([key, value]) => [key, value.trim()]));
    const level = { ...old, ...checkLevel(form, EDIT_TITLES), password: form.password };
    if (level.id !== old.id) {
        const same = levels.find((l) => l !== old && l.id === level.id);
        if (same) {
            throw new UserError(`ID ${level.id}는 이미 ${same.name}에서 쓰고 있습니다.`);
        }
        level.path = `id_${level.id}`; // 파일 이름도 ID를 따라간다
    }
    const renamed = !sameName(level.listName, old.listName || old.verifier);
    const record = level.records.find((r) => sameName(r.user, level.listName));
    if (renamed && record) {
        throw new UserError(`${record.user}님은 이 레벨에 클리어 기록이 있어 점수가 두 번 들어갑니다. [기록 등재]에서 그 기록을 먼저 삭제해 주세요.`);
    }
    const before = levelToForm(old);
    const after = levelToForm(level);
    const changes = Object.keys(EDIT_TITLES)
        .filter((key) => before[key] !== after[key])
        .map((key) => ({ title: EDIT_TITLES[key], before: before[key], after: after[key] }));
    if (!changes.length) {
        throw new UserError('바뀐 내용이 없습니다.');
    }
    return { levels: levels.map((l) => (l === old ? level : l)), level, changes };
}

/** from번째 레벨을 to번째로 옮깁니다. (0부터 셈) */
export function moveLevel(levels, from, to) {
    const next = [...levels];
    const [level] = next.splice(from, 1);
    next.splice(Math.max(0, Math.min(to, next.length)), 0, level);
    return next;
}

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** 클리어 기록을 넣습니다. 같은 플레이어의 기록이 있으면 새 내용으로 바꿉니다. */
export function addRecord(level, { user, link, hz, mobile }) {
    const player = user.trim();
    if (!player) {
        throw new UserError('플레이어 이름을 적어 주세요.');
    }
    if (sameName(player, level.listName || level.verifier)) {
        throw new UserError(`${player}님은 ${level.name}의 베리파이어라 이미 클리어 점수를 받고 있습니다.`);
    }
    if (hz.trim() && !(/^\d{1,5}$/.test(hz.trim()) && Number(hz) > 0)) {
        throw new UserError('FPS는 숫자만 적어 주세요.');
    }
    const record = { user: player, link: recordLink(link), percent: 100 };
    if (hz.trim()) {
        record.hz = Number(hz);
    }
    if (mobile) {
        record.mobile = true;
    }
    const index = level.records.findIndex((r) => sameName(r.user, player));
    const records = [...level.records];
    if (index < 0) {
        records.push(record);
    } else {
        records[index] = record;
    }
    return { level: { ...level, records }, replaced: index >= 0 };
}

function recordLink(text) {
    const value = text.trim();
    if (!value) {
        return '';
    }
    try {
        const url = new URL(value.includes('://') ? value : `https://${value}`);
        if (url.protocol === 'https:' && url.hostname.includes('.')) {
            return url.href;
        }
    } catch {
        // 아래에서 오류로 처리
    }
    throw new UserError('영상 주소가 올바르지 않습니다. https://로 시작하는 주소를 적어 주세요.');
}
