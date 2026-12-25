import { GitHub, isLive } from './github.js';
import { TEMPLATE, UserError, displayName, insertLevel, parseForms } from './levels.js';

const KEY = 'mcl-admin-key';
const $ = (id) => document.getElementById(id);
let github = null;
let ticket = 0;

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
    $('board').replaceChildren();
    $('panel').hidden = true;
    $('logout').hidden = true;
    $('login').hidden = false;
}

/** 작업하는 동안 버튼을 막고 오류를 화면에 보여 줍니다. */
async function run(message, work) {
    const buttons = [...document.querySelectorAll('button')];
    buttons.forEach((b) => (b.disabled = true));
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
    }
}

function show(levels) {
    $('board').replaceChildren(
        ...levels.map((level, i) => {
            const item = document.createElement('li');
            const label = document.createElement('label');
            const box = document.createElement('input');
            const rank = document.createElement('span');
            const name = document.createElement('span');
            box.type = 'checkbox';
            box.value = level.path;
            box.dataset.name = displayName(level);
            rank.className = 'rank';
            rank.textContent = `${i + 1}위`;
            name.textContent = displayName(level);
            label.append(box, rank, name);
            item.append(label);
            return item;
        }),
    );
}

async function login(token, remember) {
    const session = new GitHub(token);
    await session.login();
    const { levels } = await session.read();
    github = session;
    (remember ? localStorage : sessionStorage).setItem(KEY, token);
    $('token').value = '';
    $('login').hidden = true;
    $('panel').hidden = false;
    $('logout').hidden = false;
    show(levels);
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
    ticket++;
    run('불러오는 중...', async () => {
        show((await github.read()).levels);
        say('최신 순위입니다.');
    });
});

$('apply').addEventListener('click', () => {
    ticket++;
    run('적용하는 중...', async () => {
        const forms = parseForms($('form').value);
        const old = await github.read();
        let levels = old.levels;
        const notes = [];
        for (const { placement, level } of forms) {
            const result = insertLevel(levels, placement, level);
            levels = result.levels;
            const name = displayName(level);
            notes.push(
                result.before
                    ? `${name}: 이미 있던 레벨이라 내용을 고쳤습니다 (${result.before}위 → ${result.rank}위)`
                    : `${name}: ${result.rank}위에 추가했습니다`,
            );
            if (result.rank < placement) {
                notes.push(`레벨이 모자라 ${placement}위 대신 맨 끝인 ${result.rank}위에 넣었습니다`);
            }
        }
        const names = forms.map(({ level }) => displayName(level)).join(', ');
        const updated = await github.save(old, levels, `레벨 추가: ${names}`);
        show(levels);
        $('form').value = TEMPLATE;
        watch(notes.join('\n'), updated);
    });
});

let chosen = [];
$('delete').addEventListener('click', () => {
    chosen = [...document.querySelectorAll('#board input:checked')];
    if (!chosen.length) {
        say('삭제할 레벨을 먼저 고르세요.', true);
        return;
    }
    $('confirm-names').textContent = chosen.map((box) => box.dataset.name).join('\n');
    $('confirm').showModal();
});
$('confirm-no').addEventListener('click', () => $('confirm').close());
$('confirm-yes').addEventListener('click', () => {
    $('confirm').close();
    ticket++;
    const paths = new Set(chosen.map((box) => box.value));
    run('삭제하는 중...', async () => {
        const old = await github.read();
        const gone = old.levels.filter((l) => paths.has(l.path));
        if (!gone.length) {
            throw new UserError('이미 삭제된 레벨입니다.');
        }
        const levels = old.levels.filter((l) => !paths.has(l.path));
        const names = gone.map(displayName).join(', ');
        const updated = await github.save(old, levels, `레벨 삭제: ${names}`);
        show(levels);
        watch(`삭제했습니다: ${names}`, updated);
    });
});

const saved = sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
if (saved) {
    run('확인하는 중...', () => login(saved, localStorage.getItem(KEY) !== null));
}
