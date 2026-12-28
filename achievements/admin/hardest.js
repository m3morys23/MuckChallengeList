// 양식 읽기와 순위 계산

export const TEMPLATE = [
    'player', 'level name', 'creator', 'ID', 'FPS', 'Bypass and CBF', 'video', 'placement',
].map((key) => `${key}: `).join('\n');

const KEYS = {
    player: 'player',
    'level name': 'level',
    creator: 'creator',
    creators: 'creator',
    id: 'id',
    fps: 'fps',
    'bypass and cbf': 'bypass',
    video: 'video',
    placement: 'placement',
};

/** 수정 화면의 칸 이름 */
export const TITLES = {
    player: '플레이어',
    level: '하디스트 레벨',
    creator: '제작자',
    id: 'ID',
    fps: 'FPS',
    bypass: 'Bypass / CBF',
    video: '영상',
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
        if (key === 'player') {
            current = {};
            forms.push(current);
        }
        if (key) {
            if (!current) {
                throw new UserError('양식은 "player:"로 시작해야 합니다.');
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
    return forms.map((form) => {
        const entry = checkEntry(form, { player: 'player', level: 'level name' });
        const placement = Number(form.placement?.match(/^#?\s*([0-9]+)\s*위?$/)?.[1]);
        if (!(placement >= 1)) {
            throw new UserError(`${entry.player}: placement는 1, 2, 3 같은 숫자로 적어 주세요.`);
        }
        return { placement, entry };
    });
}

/** 적은 내용을 확인하고 저장할 모양으로 바꿉니다. titles는 오류에 보여 줄 칸 이름입니다. */
function checkEntry(form, titles) {
    for (const key of ['player', 'level']) {
        if (!form[key]) {
            throw new UserError(`${form.player || '(이름 없음)'}: ${titles[key]} 칸을 채워 주세요.`);
        }
    }
    const id = (form.id || '').replace(/[\s,]/g, '');
    if (!/^[0-9]{0,15}$/.test(id)) {
        throw new UserError(`${form.player}: ID는 숫자만 적어 주세요.`);
    }
    return {
        player: form.player,
        level: form.level,
        creators: (form.creator || '').split(',').map((c) => c.trim()).filter(Boolean),
        id,
        fps: form.fps || '',
        bypass: form.bypass || '',
        video: youtubeUrl(form.video || '', form.player),
    };
}

function youtubeUrl(text, label) {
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
        throw new UserError(`${label}: 영상 칸에는 유튜브 영상 주소를 적어 주세요.`);
    }
    return `https://www.youtube.com/watch?v=${video}`;
}

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

/** 순위에 넣습니다. 이미 있는 플레이어면 하디스트를 새 내용으로 바꾸고 옮깁니다. */
export function insertEntry(players, placement, entry) {
    const oldIndex = players.findIndex((p) => sameName(p.player, entry.player));
    const next = players.filter((_, i) => i !== oldIndex);
    const index = Math.min(placement, next.length + 1) - 1;
    next.splice(index, 0, entry);
    return { players: next, rank: index + 1, before: oldIndex < 0 ? null : oldIndex + 1 };
}

/** 저장된 내용을 수정 화면에 보여 줄 글자로 바꿉니다. */
export function entryToForm({ creators, ...entry }) {
    return { ...entry, creator: creators.join(', ') };
}

/** 내용을 고칩니다. 순위는 그대로 둡니다. */
export function editEntry(players, old, input) {
    const form = Object.fromEntries(Object.entries(input).map(([key, value]) => [key, value.trim()]));
    const entry = checkEntry(form, TITLES);
    if (players.some((p) => p !== old && sameName(p.player, entry.player))) {
        throw new UserError(`${entry.player}님은 이미 리스트에 있습니다. 한 사람당 하나만 올릴 수 있습니다.`);
    }
    const before = entryToForm(old);
    const after = entryToForm(entry);
    const changes = Object.keys(TITLES)
        .filter((key) => before[key] !== after[key])
        .map((key) => ({ title: TITLES[key], before: before[key], after: after[key] }));
    if (!changes.length) {
        throw new UserError('바뀐 내용이 없습니다.');
    }
    return { players: players.map((p) => (p === old ? entry : p)), entry, changes };
}

/** from번째를 to번째로 옮깁니다. (0부터 셈) */
export function moveEntry(players, from, to) {
    const next = [...players];
    const [entry] = next.splice(from, 1);
    next.splice(Math.max(0, Math.min(to, next.length)), 0, entry);
    return next;
}
