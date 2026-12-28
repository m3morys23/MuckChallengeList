import { GitHub, isLive } from './github.js';
import {
    TEMPLATE, TITLES, UserError, editEntry, entryToForm, insertEntry, moveEntry, parseForms,
} from './hardest.js';

const KEY = 'ma-admin-key';
const $ = (id) => document.getElementById(id);
let github = null;
let ticket = 0;
let saved = []; // GitHub에 저장된 순서
let order = []; // 화면에서 바꾸는 중인 순서
let moved = new Set(); // 직접 옮긴 플레이어
let editing = null; // 수정 화면에 불러온 플레이어

const names = (players) => players.map((p) => p.player).join('\n');
const isDirty = () => names(saved) !== names(order);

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
    show([]);
    $('panel').hidden = true;
    $('logout').hidden = true;
    $('login').hidden = false;
}

/** 작업하는 동안 버튼을 막고 오류를 화면에 보여 줍니다. */
async function run(message, work) {
    const buttons = [...document.querySelectorAll('button')];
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

/** 저장된 최신 목록으로 화면 전체를 다시 그립니다. */
function show(players) {
    saved = players;
    order = players;
    moved = new Set();
    const selected = $('edit-target').value;
    $('edit-target').replaceChildren(
        ...players.map(({ player, level }, i) => new Option(`${i + 1}위 ${player} - ${level}`, player)),
    );
    if (players.some((p) => p.player === selected)) {
        $('edit-target').value = selected;
    }
    drawBoard();
    // 고치던 내용이 있으면 지우지 않는다
    if (!editing || editing.player !== $('edit-target').value || !isEdited()) {
        fillEdit();
    }
}

const editForm = () =>
    Object.fromEntries(Object.keys(TITLES).map((key) => [key, $(`edit-${key}`).value]));

function isEdited() {
    const before = entryToForm(editing);
    return Object.entries(editForm()).some(([key, value]) => value !== before[key]);
}

/** 고른 플레이어의 저장된 내용을 수정 화면에 채웁니다. */
function fillEdit() {
    editing = saved.find((p) => p.player === $('edit-target').value) ?? null;
    const form = editing ? entryToForm(editing) : {};
    for (const key of Object.keys(TITLES)) {
        $(`edit-${key}`).value = form[key] ?? '';
    }
}

function make(tag, props, ...children) {
    const element = Object.assign(document.createElement(tag), props);
    element.append(...children);
    return element;
}

function move(from, to) {
    moved.add(order[from].player);
    order = moveEntry(order, from, to);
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
        ...order.map(({ player, level }, i) => {
            const box = make('input', { type: 'checkbox', value: player, checked: checked.has(player) });
            const rank = make('input', { type: 'text', inputMode: 'numeric', value: i + 1, ariaLabel: `${player} 순위` });
            rank.addEventListener('change', () => {
                const to = Number(rank.value);
                if (Number.isInteger(to) && to >= 1) {
                    move(i, to - 1);
                } else {
                    rank.value = i + 1;
                }
            });
            const up = make('button', { type: 'button', textContent: '▲', disabled: i === 0, ariaLabel: `${player} 한 칸 위로` });
            const down = make('button', { type: 'button', textContent: '▼', disabled: i === order.length - 1, ariaLabel: `${player} 한 칸 아래로` });
            up.addEventListener('click', () => move(i, i - 1));
            down.addEventListener('click', () => move(i, i + 1));
            return make(
                'li',
                { className: moved.has(player) ? 'moved' : '' },
                rank, make('label', {}, box, ` ${player} - ${level}`), up, down,
            );
        }),
    );
    $('save-order').disabled = !isDirty();
    $('reset-order').disabled = !isDirty();
}

let answer = () => {};
function ask(title, text) {
    $('confirm-title').textContent = title;
    $('confirm-names').textContent = text;
    $('confirm').returnValue = '';
    $('confirm').showModal();
    return new Promise((resolve) => (answer = resolve));
}

/** 최신 목록을 읽어 고친 뒤 저장합니다. change는 { players, message, text }를 돌려줍니다. */
function edit(status, change, done = () => {}) {
    return run(status, async () => {
        if (isDirty() && change !== changeOrder) {
            throw new UserError('저장하지 않은 순위 변경이 있습니다. 먼저 [순위 저장]이나 [되돌리기]를 눌러 주세요.');
        }
        const old = await github.read();
        const { players, message, text } = change(old.players);
        const updated = await github.save(old, players, `[Muck Achievements] ${message}`);
        show(players);
        done();
        watch(text, updated);
    });
}

function findPlayer(players, player) {
    const entry = players.find((p) => p.player === player);
    if (!entry) {
        throw new UserError(`${player}님은 리스트에 없습니다. [새로고침]을 눌러 주세요.`);
    }
    return entry;
}

function changeOrder(players) {
    if (names(players) !== names(saved)) {
        throw new UserError('그사이 리스트가 바뀌었습니다. [새로고침]을 누른 뒤 다시 옮겨 주세요.');
    }
    const next = order.map(({ player }) => findPlayer(players, player));
    const notes = next
        .filter((p) => moved.has(p.player) && players.indexOf(p) !== next.indexOf(p))
        .map((p) => `${p.player} ${players.indexOf(p) + 1}위 → ${next.indexOf(p) + 1}위`);
    const summary = notes.join(', ') || '여러 명';
    return { players: next, message: `순위 변경: ${summary}`, text: `순위를 바꿨습니다: ${summary}` };
}

async function login(token, remember) {
    const session = new GitHub(token);
    await session.login();
    const { players } = await session.read();
    github = session;
    (remember ? localStorage : sessionStorage).setItem(KEY, token);
    $('token').value = '';
    $('login').hidden = true;
    $('panel').hidden = false;
    $('logout').hidden = false;
    show(players);
    say('양식을 채우고 [사이트에 적용]을 누르세요.');
}

async function watch(text, updated) {
    const mine = ++ticket;
    say(`${text}\n저장 완료. 사이트에 나타나기까지 최대 5분쯤 걸립니다...`);
    for (let i = 0; i < 40; i++) {
        await new Promise((resolve) => setTimeout(resolve, 10000));
        if (mine !== ticket) {
            return;
        }
        if (await isLive(updated).catch(() => false)) {
            if (mine === ticket) {
                say(`${text}\n사이트에 반영됐습니다.`);
            }
            return;
        }
    }
    say(`${text}\n저장은 됐지만 사이트 반영을 확인하지 못했습니다. 잠시 뒤 사이트를 확인해 주세요.`);
}

$('form').value = TEMPLATE;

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
        show((await github.read()).players);
        fillEdit();
        say('최신 순위입니다.');
    });
});

const TABS = ['add', 'edit'];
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
        (players) => {
            const notes = [];
            const forms = parseForms($('form').value);
            for (const { placement, entry } of forms) {
                const result = insertEntry(players, placement, entry);
                players = result.players;
                notes.push(
                    result.before
                        ? `${entry.player}: 하디스트를 바꿨습니다. ${entry.level} (${result.before}위 → ${result.rank}위)`
                        : `${entry.player} - ${entry.level}: ${result.rank}위에 추가했습니다`,
                );
                if (result.rank < placement) {
                    notes.push(`인원이 모자라 ${placement}위 대신 맨 끝인 ${result.rank}위에 넣었습니다`);
                }
            }
            const added = forms.map(({ entry }) => `${entry.player} - ${entry.level}`).join(', ');
            return { players, message: `하디스트 추가: ${added}`, text: notes.join('\n') };
        },
        () => ($('form').value = TEMPLATE),
    );
});

$('edit-target').addEventListener('change', fillEdit);
$('edit-reset').addEventListener('click', fillEdit);

$('edit-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!editing) {
        say('고칠 플레이어가 없습니다.', true);
        return;
    }
    const opened = editing;
    const input = editForm();
    let { player } = opened;
    edit(
        '수정하는 중...',
        (players) => {
            const old = findPlayer(players, opened.player);
            if (JSON.stringify(entryToForm(old)) !== JSON.stringify(entryToForm(opened))) {
                throw new UserError('그사이 내용이 바뀌었습니다. [새로고침]을 누른 뒤 다시 고쳐 주세요.');
            }
            const result = editEntry(players, old, input);
            player = result.entry.player;
            const lines = result.changes.map((c) => `${c.title}: ${c.before || '(없음)'} → ${c.after || '(없음)'}`);
            return {
                players: result.players,
                message: `정보 수정: ${player} (${result.changes.map((c) => c.title).join(', ')})`,
                text: `${player}님의 정보를 고쳤습니다\n${lines.join('\n')}`,
            };
        },
        () => {
            $('edit-target').value = player;
            fillEdit();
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
    if (!chosen.size) {
        say('삭제할 플레이어를 먼저 체크하세요.', true);
        return;
    }
    if (!(await ask('리스트에서 삭제할까요?', [...chosen].join('\n')))) {
        return;
    }
    edit('삭제하는 중...', (players) => {
        const gone = players.filter((p) => chosen.has(p.player)).map((p) => p.player);
        if (!gone.length) {
            throw new UserError('이미 삭제된 플레이어입니다.');
        }
        return {
            players: players.filter((p) => !chosen.has(p.player)),
            message: `삭제: ${gone.join(', ')}`,
            text: `삭제했습니다: ${gone.join(', ')}`,
        };
    });
});

const savedKey = sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
if (savedKey) {
    run('확인하는 중...', () => login(savedKey, localStorage.getItem(KEY) !== null));
}
