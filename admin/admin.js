import { config } from '/js/config.js';
import { GitHub, isLive } from './github.js';
import {
    EDIT_TITLES, TEMPLATE, UserError, addRecord, editLevel, insertLevel, levelToForm, moveLevel, parseForms,
} from './levels.js';

const KEY = 'mcl-admin-key';
const $ = (id) => document.getElementById(id);
let github = null;
let ticket = 0;
let list = config.lists[0]; // 지금 관리하는 리스트
let saved = []; // GitHub에 저장된 순서
let order = []; // 화면에서 바꾸는 중인 순서
let moved = new Set(); // 직접 옮긴 레벨
let editing = null; // 수정 화면에 불러온 레벨

const paths = (levels) => levels.map((l) => l.path).join('\n');
const isDirty = () => paths(saved) !== paths(order);

function say(text, error = false) {
    $('status').textContent = text;
    $('status').classList.toggle('error', error);
}

function forget() {
    sessionStorage.removeItem(KEY);
    localStorage.removeItem(KEY);
    github = null;
    ticket++;
    $('token').value = '';
    pickList(config.lists[0]);
    show([]);
    $('record-form').reset();
    $('panel').hidden = true;
    $('logout').hidden = true;
    $('login').hidden = false;
}

/** 작업하는 동안 버튼을 막고 오류를 화면에 보여 줍니다. */
async function run(message, work) {
    const buttons = [...document.querySelectorAll('button, #list')];
    buttons.forEach((b) => (b.disabled = true));
    ticket++;
    say(message);
    try {
        await work();
    } catch (error) {
        if (error.badToken) {
            forget();
        }
        if (!(error instanceof UserError)) {
            console.error(error);
        }
        say(error instanceof UserError ? error.message : '예상하지 못한 오류가 났습니다. 새로고침한 뒤 순위를 확인해 주세요.', true);
    } finally {
        buttons.forEach((b) => (b.disabled = false));
        drawBoard();
    }
}

function pickList(next) {
    list = next;
    $('list').value = list.id;
    $('apply').textContent = `${list.name}에 적용`;
    $('board-title').textContent = `${list.name} 순위 변경`;
}

/** 저장된 최신 목록으로 화면 전체를 다시 그립니다. */
function show(levels) {
    saved = levels;
    order = levels;
    moved = new Set();
    for (const id of ['record-level', 'edit-level']) {
        const selected = $(id).value;
        $(id).replaceChildren(
            ...levels.map((level, i) => new Option(`${i + 1}위 ${level.name}`, level.path)),
        );
        if (levels.some((l) => l.path === selected)) {
            $(id).value = selected;
        }
    }
    drawBoard();
    drawRecords();
    // 고치던 내용이 있으면 지우지 않는다
    if (!editing || editing.path !== $('edit-level').value || !isEdited()) {
        fillEdit();
    }
}

const editForm = () =>
    Object.fromEntries(Object.keys(EDIT_TITLES).map((key) => [key, $(`edit-${key}`).value]));

function isEdited() {
    const before = levelToForm(editing);
    return Object.entries(editForm()).some(([key, value]) => value !== before[key]);
}

/** 고른 레벨의 저장된 내용을 수정 화면에 채웁니다. */
function fillEdit() {
    editing = saved.find((l) => l.path === $('edit-level').value) ?? null;
    const form = editing ? levelToForm(editing) : {};
    for (const key of Object.keys(EDIT_TITLES)) {
        $(`edit-${key}`).value = form[key] ?? '';
    }
}

function make(tag, props, ...children) {
    const element = Object.assign(document.createElement(tag), props);
    element.append(...children);
    return element;
}

function move(from, to) {
    moved.add(order[from].path);
    order = moveLevel(order, from, to);
    if (!isDirty()) {
        moved.clear();
    }
    drawBoard();
}

function drawBoard() {
    const checked = new Set(
        [...document.querySelectorAll('#board input:checked')].map((box) => box.value),
    );
    $('board').replaceChildren(
        ...order.map((level, i) => {
            const box = make('input', { type: 'checkbox', value: level.path, checked: checked.has(level.path) });
            const rank = make('input', { type: 'text', inputMode: 'numeric', value: i + 1, ariaLabel: `${level.name} 순위` });
            rank.addEventListener('change', () => {
                const to = Number(rank.value);
                if (Number.isInteger(to) && to >= 1) {
                    move(i, to - 1);
                } else {
                    rank.value = i + 1;
                }
            });
            const up = make('button', { type: 'button', textContent: '▲', disabled: i === 0, ariaLabel: `${level.name} 한 칸 위로` });
            const down = make('button', { type: 'button', textContent: '▼', disabled: i === order.length - 1, ariaLabel: `${level.name} 한 칸 아래로` });
            up.addEventListener('click', () => move(i, i - 1));
            down.addEventListener('click', () => move(i, i + 1));
            return make(
                'li',
                { className: moved.has(level.path) ? 'moved' : '' },
                rank, make('label', {}, box, ` ${level.name}`), up, down,
            );
        }),
    );
    $('save-order').disabled = !isDirty();
    $('reset-order').disabled = !isDirty();
}

function drawRecords() {
    const level = saved.find((l) => l.path === $('record-level').value);
    $('records-title').textContent = level ? `${level.name}의 기록 ${level.records.length}개` : '';
    $('records').replaceChildren(
        ...(level?.records ?? []).map((record) => {
            const details = [record.hz && `${record.hz}FPS`, record.mobile && '모바일'].filter(Boolean).join(', ');
            const remove = make('button', { type: 'button', className: 'danger', textContent: '삭제', ariaLabel: `${record.user} 기록 삭제` });
            remove.addEventListener('click', () => removeRecord(level, record));
            return make('li', {}, make('span', { textContent: record.user + (details && ` (${details})`) }), remove);
        }),
    );
}

let answer = () => {};
function ask(title, names, note) {
    $('confirm-title').textContent = title;
    $('confirm-names').textContent = names;
    $('confirm-note').textContent = note;
    $('confirm').returnValue = '';
    $('confirm').showModal();
    return new Promise((resolve) => (answer = resolve));
}

/** 최신 목록을 읽어 고친 뒤 저장합니다. change는 { levels, message, text }를 돌려줍니다. */
function edit(status, change, done = () => {}) {
    return run(status, async () => {
        if (isDirty() && change !== changeOrder) {
            throw new UserError('저장하지 않은 순위 변경이 있습니다. 먼저 [순위 저장]이나 [되돌리기]를 눌러 주세요.');
        }
        const { dir, name } = list;
        const old = await github.read(dir);
        const { levels, message, text } = change(old.levels);
        const mark = list === config.lists[0] ? '' : `[${name}] `;
        const updated = await github.save(old, levels, mark + message);
        show(levels);
        done();
        watch(mark + text, updated, dir);
    });
}

function findLevel(levels, path) {
    const level = levels.find((l) => l.path === path);
    if (!level) {
        throw new UserError('이 레벨은 이미 삭제됐습니다. [새로고침]을 눌러 주세요.');
    }
    return level;
}

function changeOrder(levels) {
    if (paths(levels) !== paths(saved)) {
        throw new UserError('그사이 리스트가 바뀌었습니다. [새로고침]을 누른 뒤 다시 옮겨 주세요.');
    }
    const next = order.map((level) => findLevel(levels, level.path));
    const notes = next
        .filter((l) => moved.has(l.path) && levels.indexOf(l) !== next.indexOf(l))
        .map((l) => `${l.name} ${levels.indexOf(l) + 1}위 → ${next.indexOf(l) + 1}위`);
    const summary = notes.join(', ') || '여러 레벨';
    return { levels: next, message: `순위 변경: ${summary}`, text: `순위를 바꿨습니다: ${summary}` };
}

async function removeRecord({ path, name }, { user }) {
    if (!(await ask('기록을 삭제할까요?', `${name} - ${user}`, '플레이어 순위의 점수도 함께 빠집니다.'))) {
        return;
    }
    edit('삭제하는 중...', (levels) => {
        const level = findLevel(levels, path);
        const records = level.records.filter((r) => r.user !== user);
        return {
            levels: levels.map((l) => (l === level ? { ...level, records } : l)),
            message: `기록 삭제: ${name} - ${user}`,
            text: `${name}에서 ${user}님의 기록을 삭제했습니다`,
        };
    });
}

async function login(token, remember) {
    const session = new GitHub(token);
    await session.login();
    const { levels } = await session.read(list.dir);
    github = session;
    (remember ? localStorage : sessionStorage).setItem(KEY, token);
    $('token').value = '';
    $('login').hidden = true;
    $('panel').hidden = false;
    $('logout').hidden = false;
    show(levels);
    say('고칠 리스트를 고르고 작업을 시작하세요.');
}

async function watch(text, updated, dir) {
    const mine = ++ticket;
    say(`${text}\n저장 완료. 사이트에 나타나기까지 최대 5분쯤 걸립니다...`);
    for (let i = 0; i < 40; i++) {
        await new Promise((resolve) => setTimeout(resolve, 10000));
        if (mine !== ticket) {
            return;
        }
        if (await isLive(updated, dir).catch(() => false)) {
            if (mine === ticket) {
                say(`${text}\n사이트에 반영됐습니다.`);
            }
            return;
        }
    }
    say(`${text}\n저장은 됐지만 사이트 반영을 확인하지 못했습니다. 잠시 뒤 사이트를 확인해 주세요.`);
}

$('form').value = TEMPLATE;
$('list').replaceChildren(...config.lists.map(({ id, name }) => new Option(name, id)));
pickList(list);

$('list').addEventListener('change', async () => {
    const next = config.lists.find(({ id }) => id === $('list').value);
    $('list').value = list.id; // 불러오기에 성공해야 바뀐다
    if (isDirty() || (editing && isEdited())) {
        say('저장하지 않은 내용이 있습니다. 저장하거나 [되돌리기]를 누른 뒤 리스트를 바꿔 주세요.', true);
        return;
    }
    await run('불러오는 중...', async () => {
        const { levels } = await github.read(next.dir);
        pickList(next);
        show(levels);
        say(`이제 ${next.name}를 관리합니다. 레벨 ${levels.length}개가 있습니다.`);
    });
});

$('login-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const token = $('token').value.trim();
    run('확인하는 중...', () => login(token, $('remember').checked));
});

$('logout').addEventListener('click', () => {
    forget();
    say('로그아웃했습니다.');
});

$('clear').addEventListener('click', () => {
    $('form').value = TEMPLATE;
});

$('refresh').addEventListener('click', () => {
    run('불러오는 중...', async () => {
        show((await github.read(list.dir)).levels);
        fillEdit();
        say('최신 순위입니다.');
    });
});

const TABS = ['level', 'edit', 'record'];
for (const name of TABS) {
    $(`tab-${name}`).addEventListener('click', () => {
        for (const other of TABS) {
            $(`tab-${other}`).setAttribute('aria-selected', String(other === name));
            $(`view-${other}`).hidden = other !== name;
        }
    });
}

$('apply').addEventListener('click', () => {
    edit(
        '적용하는 중...',
        (levels) => {
            const notes = [];
            const forms = parseForms($('form').value);
            for (const { placement, level } of forms) {
                const result = insertLevel(levels, placement, level);
                levels = result.levels;
                notes.push(
                    result.before
                        ? `${level.name}: 이미 있던 레벨이라 내용을 고쳤습니다 (${result.before}위 → ${result.rank}위)`
                        : `${level.name}: ${result.rank}위에 추가했습니다`,
                );
                if (result.rank < placement) {
                    notes.push(`레벨이 모자라 ${placement}위 대신 맨 끝인 ${result.rank}위에 넣었습니다`);
                }
            }
            const names = forms.map(({ level }) => level.name).join(', ');
            return { levels, message: `레벨 추가: ${names}`, text: notes.join('\n') };
        },
        () => ($('form').value = TEMPLATE),
    );
});

$('edit-level').addEventListener('change', fillEdit);
$('edit-reset').addEventListener('click', fillEdit);

// 순위 표시 이름이 베리파이어와 같았다면 베리파이어를 고칠 때 함께 바꾼다
let lastVerifier = '';
$('edit-verifier').addEventListener('focus', () => (lastVerifier = $('edit-verifier').value));
$('edit-verifier').addEventListener('input', () => {
    if ($('edit-listName').value === lastVerifier) {
        $('edit-listName').value = $('edit-verifier').value;
    }
    lastVerifier = $('edit-verifier').value;
});

$('edit-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!editing) {
        say('고칠 레벨이 없습니다.', true);
        return;
    }
    const opened = editing;
    const input = editForm();
    let path = opened.path;
    edit(
        '수정하는 중...',
        (levels) => {
            const old = findLevel(levels, opened.path);
            if (JSON.stringify(levelToForm(old)) !== JSON.stringify(levelToForm(opened))) {
                throw new UserError('그사이 이 레벨의 내용이 바뀌었습니다. [새로고침]을 누른 뒤 다시 고쳐 주세요.');
            }
            const result = editLevel(levels, old, input);
            path = result.level.path;
            const lines = result.changes.map((c) => `${c.title}: ${c.before || '(없음)'} → ${c.after || '(없음)'}`);
            return {
                levels: result.levels,
                message: `레벨 수정: ${result.level.name} (${result.changes.map((c) => c.title).join(', ')})`,
                text: `${result.level.name}의 정보를 고쳤습니다\n${lines.join('\n')}`,
            };
        },
        () => {
            $('edit-level').value = path;
            fillEdit();
        },
    );
});

$('record-level').addEventListener('change', drawRecords);

$('record-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const path = $('record-level').value;
    const input = {
        user: $('record-user').value,
        link: $('record-link').value,
        hz: $('record-hz').value,
        mobile: $('record-mobile').checked,
    };
    edit(
        '등재하는 중...',
        (levels) => {
            const old = findLevel(levels, path);
            const { level, replaced } = addRecord(old, input);
            const user = input.user.trim();
            return {
                levels: levels.map((l) => (l === old ? level : l)),
                message: `기록 등재: ${level.name} - ${user}`,
                text: replaced
                    ? `${level.name}에 있던 ${user}님의 기록을 새 내용으로 바꿨습니다`
                    : `${level.name}에 ${user}님의 클리어 기록을 등재했습니다`,
            };
        },
        () => {
            for (const id of ['record-user', 'record-link', 'record-hz']) {
                $(id).value = '';
            }
            $('record-mobile').checked = false;
        },
    );
});

$('save-order').addEventListener('click', () => edit('저장하는 중...', changeOrder));
$('reset-order').addEventListener('click', () => {
    order = saved;
    moved.clear();
    drawBoard();
});

$('confirm-yes').addEventListener('click', () => $('confirm').close('yes'));
$('confirm-no').addEventListener('click', () => $('confirm').close());
$('confirm').addEventListener('close', () => answer($('confirm').returnValue === 'yes'));

$('delete').addEventListener('click', async () => {
    const chosen = new Set([...document.querySelectorAll('#board input:checked')].map((box) => box.value));
    const names = saved.filter((l) => chosen.has(l.path)).map((l) => l.name);
    if (!names.length) {
        say('삭제할 레벨을 먼저 체크하세요.', true);
        return;
    }
    if (!(await ask('레벨을 삭제할까요?', names.join('\n'), '기록도 함께 삭제됩니다.'))) {
        return;
    }
    edit('삭제하는 중...', (levels) => {
        const gone = levels.filter((l) => chosen.has(l.path)).map((l) => l.name);
        if (!gone.length) {
            throw new UserError('이미 삭제된 레벨입니다.');
        }
        return {
            levels: levels.filter((l) => !chosen.has(l.path)),
            message: `레벨 삭제: ${gone.join(', ')}`,
            text: `삭제했습니다: ${gone.join(', ')}`,
        };
    });
});

const savedKey = sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
if (savedKey) {
    run('확인하는 중...', () => login(savedKey, localStorage.getItem(KEY) !== null));
}
