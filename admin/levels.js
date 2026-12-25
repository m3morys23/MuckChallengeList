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

function checkForm(form) {
    const label = form.name || '(이름 없음)';
    const need = (key, title) => {
        if (!form[key]) {
            throw new UserError(`${label}: ${title} 칸을 채워 주세요.`);
        }
        return form[key];
    };

    const name = need('name', 'level name');
    const verifier = need('verifier', 'verifier');
    const id = need('id', 'ID').replace(/[\s,]/g, '');
    if (!/^[0-9]{1,15}$/.test(id)) {
        throw new UserError(`${label}: ID는 숫자만 적어 주세요.`);
    }
    const placement = Number(need('placement', 'placement').match(/^#?\s*([0-9]+)\s*위?$/)?.[1]);
    if (!(placement >= 1)) {
        throw new UserError(`${label}: placement는 1, 2, 3 같은 숫자로 적어 주세요.`);
    }
    const creators = (form.creator || '').split(',').map((c) => c.trim()).filter(Boolean);
    const publisher = form.publisher || creators[0];
    if (!publisher) {
        throw new UserError(`${label}: creator나 publisher 중 하나는 채워 주세요.`);
    }

    return {
        placement,
        level: {
            id: Number(id),
            name,
            listName: form.listName || name,
            author: publisher,
            creators: creators.length ? creators : [publisher],
            verifier,
            verification: youtubeUrl(form.video || '', label),
            fps: form.fps || '',
            bypass: form.bypass || '',
            percentToQualify: 100,
        },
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

export const displayName = (level) => level.listName || level.name;
