"""MuckChallengeList 레벨 추가 프로그램.

양식을 붙여넣고 [적용]을 누르면 GitHub의 데이터를 고칩니다.
사이트는 그 데이터를 직접 읽으므로 따로 배포하지 않아도 바뀝니다.
필요한 것: GitHub CLI(gh) 로그인.
"""
import io
import json
import os
import re
import shutil
import subprocess
import threading
import time
import urllib.request
import zipfile
from datetime import datetime, timezone
from urllib.parse import parse_qs, urlparse

REPO = 'm3morys23/MuckChallengeList'
BRANCH = os.environ.get('MCL_BRANCH', 'main')
SITE = 'https://muckchallengelist.pages.dev/'

TEMPLATE = '''level name: 
creator: 
publisher: 
verifier: 
FPS: 
Bypass and CBF: 
ID: 
video: 
name on list: 
placement: '''

KEYS = {
    'level name': 'name',
    'creator': 'creator',
    'creators': 'creator',
    'publisher': 'publisher',
    'verifier': 'verifier',
    'fps': 'fps',
    'bypass and cbf': 'bypass',
    'id': 'id',
    'video': 'video',
    'name on list': 'listName',
    'placement': 'placement',
}


class UserError(Exception):
    """사용자에게 그대로 보여줄 오류."""


# ---------- 양식 읽기 ----------

def parse_forms(text):
    forms, current, last = [], None, None
    for line in text.replace('\ufeff', '').splitlines():
        key, colon, value = line.partition(':')
        key = KEYS.get(re.sub(r'\s+', ' ', key.strip(' \t*-_`>')).lower()) if colon else None
        value = value.strip(' \t*`')
        if key == 'name':
            current = {}
            forms.append(current)
        if key:
            if current is None:
                raise UserError('양식은 "level name:"으로 시작해야 합니다.')
            current[key], last = value, key
        elif line.strip() and current is not None and last and not current[last]:
            current[last] = line.strip()  # 값을 다음 줄에 적은 경우
        elif line.strip():
            raise UserError(f'읽을 수 없는 줄이 있습니다:\n{line.strip()}')
    if not forms:
        raise UserError('양식이 비어 있습니다.')
    return [check_form(form) for form in forms]


def check_form(form):
    label = form.get('name') or '(이름 없음)'

    def need(key, title):
        if not form.get(key):
            raise UserError(f'{label}: {title} 칸을 채워 주세요.')
        return form[key]

    name = need('name', 'level name')
    verifier = need('verifier', 'verifier')
    level_id = re.sub(r'[\s,]', '', need('id', 'ID'))
    if not re.fullmatch(r'[0-9]+', level_id):
        raise UserError(f'{label}: ID는 숫자만 적어 주세요.')
    placement = re.fullmatch(r'#?\s*([0-9]+)\s*위?', need('placement', 'placement'))
    if not placement or int(placement[1]) < 1:
        raise UserError(f'{label}: placement는 1, 2, 3 같은 숫자로 적어 주세요.')

    creators = [c.strip() for c in re.split(r'[,\n]', form.get('creator', '')) if c.strip()]
    publisher = form.get('publisher') or (creators[0] if creators else '')
    if not publisher:
        raise UserError(f'{label}: creator나 publisher 중 하나는 채워 주세요.')

    return int(placement[1]), {
        'id': int(level_id),
        'name': name,
        'listName': form.get('listName') or name,
        'author': publisher,
        'creators': creators or [publisher],
        'verifier': verifier,
        'verification': youtube_url(form.get('video', ''), label),
        'fps': form.get('fps', ''),
        'bypass': form.get('bypass', ''),
        'percentToQualify': 100,
    }


def youtube_url(url, label):
    url = url.strip(' <>')
    if not url:
        return ''
    parts = urlparse(url if '://' in url else 'https://' + url)
    host = (parts.hostname or '').lower()
    video = ''
    if host == 'youtu.be':
        video = parts.path.strip('/').split('/')[0]
    elif host == 'youtube.com' or host.endswith('.youtube.com'):
        video = parse_qs(parts.query).get('v', [''])[0]
        match = re.match(r'/(?:shorts|embed|live|v)/([^/]+)', parts.path)
        video = video or (match[1] if match else '')
    if not re.fullmatch(r'[\w-]{11}', video, re.ASCII):
        raise UserError(f'{label}: video에는 유튜브 영상 주소를 적어 주세요.')
    return f'https://www.youtube.com/watch?v={video}'


# ---------- 순위 계산 ----------

def insert_level(levels, placement, level):
    """levels는 1위부터의 목록. 같은 ID가 있으면 내용을 고치고 위치를 옮긴다."""
    old = next((l for l in levels if l['id'] == level['id']), None)
    before = levels.index(old) + 1 if old else None
    rest = [l for l in levels if l is not old]
    new = {**(old or {'path': f"id_{level['id']}", 'password': '', 'records': []}), **level}
    index = min(placement, len(rest) + 1) - 1
    rest.insert(index, new)
    return rest, index + 1, before


def display_name(level):
    return level.get('listName') or level['name']


# ---------- GitHub ----------

def find_gh():
    return shutil.which('gh') or r'C:\Program Files\GitHub CLI\gh.exe'


def gh(path, method='GET', body=None, raw=False):
    command = [find_gh(), 'api', path, '-X', method]
    if body is not None:
        command += ['--input', '-']
    try:
        result = subprocess.run(
            command,
            input=json.dumps(body).encode() if body is not None else None,
            stdin=subprocess.DEVNULL if body is None else None,
            capture_output=True,
            timeout=60,
            creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0),
        )
    except FileNotFoundError:
        raise UserError('GitHub CLI(gh)를 찾지 못했습니다. https://cli.github.com 에서 설치해 주세요.')
    except subprocess.TimeoutExpired:
        raise UserError('GitHub가 응답하지 않습니다. [새로고침]으로 반영됐는지 확인한 뒤 다시 시도해 주세요.')
    if result.returncode:
        error = result.stderr.decode('utf-8', 'replace').strip()
        if 'auth login' in error or 'HTTP 401' in error:
            raise UserError('GitHub 로그인이 풀렸습니다. 터미널에서 gh auth login 을 실행해 주세요.')
        if 'fast forward' in error:
            raise UserError('그사이 다른 사람이 리스트를 고쳤습니다. 다시 눌러 주세요.')
        raise UserError(f'GitHub 오류:\n{error[:400]}')
    return result.stdout if raw else json.loads(result.stdout)


def read_list():
    """현재 커밋과 그 시점의 레벨 목록, 운영진을 읽는다."""
    commit = gh(f'repos/{REPO}/git/ref/heads/{BRANCH}')['object']['sha']
    archive = zipfile.ZipFile(io.BytesIO(gh(f'repos/{REPO}/zipball/{commit}', raw=True)))
    files = {n.split('/', 1)[1]: n for n in archive.namelist() if '/' in n}

    def load(name):
        path = f'data/{name}.json'
        if path not in files:
            raise UserError(f'{path} 파일이 없습니다.')
        try:
            return json.loads(archive.read(files[path]).decode('utf-8-sig'))
        except ValueError as error:
            raise UserError(f'{path} 파일의 형식이 잘못됐습니다. 쉼표를 확인해 주세요.\n{error}')

    levels = [{**load(path), 'path': path} for path in load('_list')]
    return commit, levels, load('_editors')


def dump(value):
    return json.dumps(value, ensure_ascii=False, indent=4) + '\n'


def make_bundle(levels, editors):
    return {
        'updated': datetime.now(timezone.utc).isoformat(timespec='milliseconds'),
        'editors': editors,
        'levels': levels,
    }


def save_list(commit, old, new, editors, message):
    """바뀐 파일을 한 번의 커밋으로 저장한다. 중간에 실패하면 아무것도 바뀌지 않는다."""
    bundle = make_bundle(new, editors)
    before = {l['path']: l for l in old}
    files = {
        'data/_list.json': dump([l['path'] for l in new]),
        'data/all.json': dump(bundle),
    }
    for level in new:
        if before.get(level['path']) != level:
            content = {k: v for k, v in level.items() if k != 'path'}
            files[f"data/{level['path']}.json"] = dump(content)
    tree = [{'path': p, 'mode': '100644', 'type': 'blob', 'content': c} for p, c in files.items()]
    kept = {l['path'] for l in new}
    tree += [
        {'path': f'data/{p}.json', 'mode': '100644', 'type': 'blob', 'sha': None}
        for p in before if p not in kept
    ]
    base = gh(f'repos/{REPO}/git/commits/{commit}')['tree']['sha']
    tree_sha = gh(f'repos/{REPO}/git/trees', 'POST', {'base_tree': base, 'tree': tree})['sha']
    # 개인 이메일이 공개 저장소에 남지 않도록 GitHub의 비공개용 주소를 쓴다
    user = gh('user')
    author = {
        'name': user['login'],
        'email': f"{user['id']}+{user['login']}@users.noreply.github.com",
    }
    created = gh(f'repos/{REPO}/git/commits', 'POST', {
        'message': message, 'tree': tree_sha, 'parents': [commit],
        'author': author, 'committer': author,
    })['sha']
    gh(f'repos/{REPO}/git/refs/heads/{BRANCH}', 'PATCH', {'sha': created, 'force': False})
    return bundle['updated']


def add_levels(text):
    forms = parse_forms(text)
    commit, old, editors = read_list()
    new, notes = old, []
    for placement, level in forms:
        new, rank, before = insert_level(new, placement, level)
        title = display_name(level)
        if before:
            notes.append(f'{title}: 이미 있던 레벨이라 내용을 고쳤습니다 ({before}위 → {rank}위)')
        else:
            notes.append(f'{title}: {rank}위에 추가했습니다')
        if rank < placement:
            notes.append(f'  레벨이 모자라 {placement}위 대신 맨 끝인 {rank}위에 넣었습니다')
    updated = save_list(commit, old, new, editors, '레벨 추가: ' + ', '.join(display_name(l) for _, l in forms))
    return new, notes, updated


def delete_levels(paths):
    commit, old, editors = read_list()
    gone = [l for l in old if l['path'] in paths]
    if not gone:
        raise UserError('이미 삭제된 레벨입니다.')
    new = [l for l in old if l['path'] not in paths]
    names = ', '.join(display_name(l) for l in gone)
    updated = save_list(commit, old, new, editors, f'레벨 삭제: {names}')
    return new, [f'삭제했습니다: {names}'], updated


def is_live(updated):
    url = f'https://raw.githubusercontent.com/{REPO}/{BRANCH}/data/all.json'
    with urllib.request.urlopen(url, timeout=10) as response:
        return json.load(response)['updated'] >= updated


# ---------- 화면 ----------

def main():
    import queue
    import tkinter as tk
    import webbrowser
    from tkinter import messagebox, ttk

    root = tk.Tk()
    root.title('MuckChallengeList 레벨 추가')
    root.geometry('900x560')
    root.minsize(720, 460)
    root.columnconfigure(0, weight=3)
    root.columnconfigure(1, weight=2)
    root.rowconfigure(1, weight=1)
    font = ('Malgun Gothic', 11)
    levels, jobs, state = [], queue.Queue(), {'wait': 0}

    ttk.Label(root, text='양식 (여러 개를 이어서 붙여넣어도 됩니다)', font=font).grid(row=0, column=0, sticky='w', padx=12, pady=(12, 4))
    ttk.Label(root, text='현재 순위', font=font).grid(row=0, column=1, sticky='w', padx=12, pady=(12, 4))

    form = tk.Text(root, font=font, undo=True, wrap='word', width=40, height=10, padx=8, pady=8)
    form.grid(row=1, column=0, sticky='nsew', padx=(12, 6))
    form.insert('1.0', TEMPLATE)

    side = ttk.Frame(root)
    side.grid(row=1, column=1, sticky='nsew', padx=(6, 12))
    side.rowconfigure(0, weight=1)
    side.columnconfigure(0, weight=1)
    board = tk.Listbox(side, font=font, selectmode='extended', activestyle='none')
    board.grid(row=0, column=0, sticky='nsew')
    bar = ttk.Scrollbar(side, command=board.yview)
    bar.grid(row=0, column=1, sticky='ns')
    board.configure(yscrollcommand=bar.set)

    left = ttk.Frame(root)
    left.grid(row=2, column=0, sticky='w', padx=12, pady=8)
    right = ttk.Frame(root)
    right.grid(row=2, column=1, sticky='w', padx=6, pady=8)
    status = tk.StringVar()
    ttk.Label(root, textvariable=status, font=font, wraplength=860, justify='left').grid(
        row=3, column=0, columnspan=2, sticky='w', padx=12, pady=(0, 12))

    buttons = []

    def button(parent, text, command):
        b = ttk.Button(parent, text=text, command=command)
        b.pack(side='left', padx=(0, 8), ipadx=6, ipady=3)
        buttons.append(b)

    def show(new):
        levels[:] = new
        board.delete(0, 'end')
        for i, level in enumerate(levels, 1):
            board.insert('end', f' {i}위  {display_name(level)}')

    def run(message, work, done):
        """인터넷 작업은 다른 스레드에서 하고 결과만 화면 스레드로 넘긴다."""
        for b in buttons:
            b.state(['disabled'])
        status.set(message)

        def thread():
            try:
                result, error = work(), None
            except UserError as e:
                result, error = None, str(e)
            except Exception as e:
                result, error = None, f'예상하지 못한 오류: {e!r}'
            jobs.put(lambda: finish(result, error))

        def finish(result, error):
            for b in buttons:
                b.state(['!disabled'])
            if error:
                status.set('실패했습니다. 사이트는 바뀌지 않았습니다.' if '응답하지' not in error else '결과를 확인하지 못했습니다.')
                messagebox.showerror('확인해 주세요', error)
            else:
                done(result)

        threading.Thread(target=thread, daemon=True).start()

    def pump():
        while not jobs.empty():
            jobs.get()()
        root.after(100, pump)

    def saved(result):
        new, notes, updated = result
        show(new)
        text = '\n'.join(notes)
        status.set(text + '\n저장 완료. 사이트에 나타나기까지 최대 5분쯤 걸립니다...')
        state['wait'] += 1
        ticket = state['wait']

        def watch():
            for _ in range(40):
                time.sleep(10)
                if ticket != state['wait']:
                    return
                try:
                    if is_live(updated):
                        jobs.put(lambda: ticket == state['wait'] and status.set(text + '\n사이트에 반영됐습니다. 새로고침하면 보입니다.'))
                        return
                except Exception:
                    pass
            jobs.put(lambda: ticket == state['wait'] and status.set(text + '\n저장은 됐지만 사이트 반영을 확인하지 못했습니다. 잠시 뒤 사이트를 확인해 주세요.'))

        threading.Thread(target=watch, daemon=True).start()

    def apply():
        text = form.get('1.0', 'end')

        def done(result):
            form.delete('1.0', 'end')
            form.insert('1.0', TEMPLATE)
            saved(result)

        run('적용하는 중...', lambda: add_levels(text), done)

    def clear():
        form.delete('1.0', 'end')
        form.insert('1.0', TEMPLATE)

    def refresh():
        def done(result):
            show(result[1])
            status.set('양식을 채우고 [사이트에 적용]을 누르세요.')

        run('현재 순위를 불러오는 중...', read_list, done)

    def delete():
        chosen = [levels[i] for i in board.curselection()]
        if not chosen:
            status.set('오른쪽 목록에서 삭제할 레벨을 먼저 고르세요. Ctrl을 누르면 여러 개를 고를 수 있습니다.')
            return
        names = '\n'.join(display_name(l) for l in chosen)
        if messagebox.askyesno('레벨 삭제', f'아래 레벨과 그 기록을 리스트에서 삭제할까요?\n\n{names}'):
            paths = {l['path'] for l in chosen}
            run('삭제하는 중...', lambda: delete_levels(paths), saved)

    button(left, '사이트에 적용', apply)
    button(left, '양식 비우기', clear)
    button(left, '사이트 열기', lambda: webbrowser.open(SITE))
    button(right, '새로고침', refresh)
    button(right, '선택한 레벨 삭제', delete)

    pump()
    refresh()
    root.mainloop()


if __name__ == '__main__':
    main()
