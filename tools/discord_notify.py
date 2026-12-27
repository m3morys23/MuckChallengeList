"""순위가 바뀌면 디스코드 채널에 알립니다.

GitHub Actions(.github/workflows/discord.yml)가 레벨 데이터가 저장될 때마다 실행합니다.
DISCORD_WEBHOOK: 채널의 웹후크 주소 (GitHub 비밀 값)
BEFORE: 저장하기 전의 커밋. 비어 있으면 연결 확인 메시지를 보냅니다.
"""
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request

SITE = 'https://muckchallengelist.pages.dev/'
COLOR = 0xFFD02F
MAX_LINES = 15


def read_lists():
    """사이트 설정에 적힌 리스트의 (id, 이름, 폴더)"""
    with open('js/config.js', encoding='utf-8') as f:
        lists = re.findall(r"\{ id: '(.*?)', name: '(.*?)', dir: '(.*?)' \}", f.read())
    if not lists:
        sys.exit('js/config.js에서 리스트를 찾지 못했습니다.')
    return lists


def read_levels(commit, folder):
    """그 커밋에서 사이트에 보이던 레벨. 아직 없던 리스트는 비어 있습니다."""
    path = f'{folder}/all.json'
    if not subprocess.check_output(['git', 'ls-tree', commit, '--', path]):
        return []
    return json.loads(subprocess.check_output(['git', 'show', f'{commit}:{path}']))['levels']


def compare(old, new):
    """(새 레벨, 직접 옮긴 레벨, 삭제된 레벨, 그 때문에 밀린 레벨). 순위는 1부터 셉니다."""
    before = {level['path']: rank for rank, level in enumerate(old, 1)}
    paths = {level['path'] for level in new}
    gone = {level['name']: level['path'] for level in old if level['path'] not in paths}
    added, kept = [], []
    for rank, level in enumerate(new, 1):
        path = level['path']
        if path not in before:
            path = gone.pop(level['name'], None)  # 레벨 ID만 고친 경우
        if path:
            kept.append((level, before.pop(path), rank))
        else:
            added.append((level, rank))
    removed = [(level, before[level['path']]) for level in old if level['path'] in before]

    # 서로의 순서가 그대로인 가장 큰 묶음은 밀린 레벨이고, 나머지가 직접 옮긴 레벨이다.
    # 두 레벨이 자리를 바꿨다면 올라간 쪽을 옮긴 레벨로 본다.
    best = []
    for i, (_, was, now) in enumerate(kept):
        count, fell, chain = max(
            (best[j] for j in range(i) if kept[j][1] < was), default=(0, 0, []))
        best.append((count + 1, fell + (now >= was), chain + [i]))
    still = set(max(best, default=(0, 0, []))[2])
    moved = [row for i, row in enumerate(kept) if i not in still]
    pushed = [row for i, row in enumerate(kept) if i in still and row[1] != row[2]]
    return added, moved, removed, pushed


def clean(name):
    """이름에 든 기호가 굵은 글씨나 링크로 바뀌지 않게 합니다."""
    return re.sub(r'([\\*_~`|<>#\[\]()])', r'\\\1', name[:60])


def cut(lines):
    more = len(lines) - MAX_LINES
    return '\n'.join(lines[:MAX_LINES] + ([f'외 {more}개'] if more > 0 else []))


def make_message(list_id, list_name, old, new):
    """디스코드에 보낼 메시지. 순위가 그대로면 None입니다."""
    added, moved, removed, pushed = compare(old, new)
    lines = [f"🆕 **{clean(level['name'])}** {rank}위에 새로 등재" for level, rank in added]
    lines += [f"{'🔼' if now < was else '🔽'} **{clean(level['name'])}** {was}위 → {now}위"
              for level, was, now in moved]
    lines += [f"❌ **{clean(level['name'])}** 리스트에서 삭제 (기존 {rank}위)" for level, rank in removed]
    if not lines:
        return None

    embed = {
        'title': f'{list_name} 순위 변동',
        'url': SITE + (f'#/{list_id}' if list_id else ''),
        'color': COLOR,
        'description': cut(lines),
    }
    if pushed:
        embed['fields'] = [{
            'name': '함께 바뀐 순위',
            'value': cut([f"{clean(level['name'])[:50]} {was}위 → {now}위" for level, was, now in pushed]),
        }]
    if added:
        video = re.search(r'(?:v=|youtu\.be/|shorts/|embed/|live/)([\w-]{11})',
                          added[0][0].get('verification') or '')
        if video:
            embed['image'] = {'url': f'https://i.ytimg.com/vi/{video[1]}/hqdefault.jpg'}
    return {'embeds': [embed]}


def send(webhook, message):
    message = {
        'username': 'Muck Challenge List',
        'allowed_mentions': {'parse': []},  # 레벨 이름에 @everyone이 있어도 알림이 가지 않는다
        **message,
    }
    request = urllib.request.Request(webhook, json.dumps(message).encode(), {
        'Content-Type': 'application/json',
        'User-Agent': f'DiscordBot ({SITE}, 1.0)',
    })
    for wait in (5, 15, 30, None):
        try:
            urllib.request.urlopen(request, timeout=20).close()
            return
        except urllib.error.HTTPError as e:
            error = f'디스코드가 거절했습니다 ({e.code})'
            if e.code in (401, 403, 404):
                sys.exit(f'{error}. DISCORD_WEBHOOK 주소가 맞는지, 웹후크가 지워지지 않았는지 확인하세요.')
            if e.code != 429 and e.code < 500:
                sys.exit(f'{error}: {e.read().decode(errors="replace")[:300]}')
        except OSError as e:
            error = f'디스코드에 연결하지 못했습니다 ({type(e).__name__})'
        if wait is None:
            sys.exit(error)
        time.sleep(wait)


def main():
    webhook = os.environ.get('DISCORD_WEBHOOK', '').strip()
    if not webhook:
        print('::warning::DISCORD_WEBHOOK이 아직 없어서 알림을 보내지 않았습니다.')
        return
    if not re.match(r'https://(\w+\.)?discord(app)?\.com/api/webhooks/', webhook):
        sys.exit('DISCORD_WEBHOOK이 디스코드 웹후크 주소가 아닙니다.')

    before = os.environ.get('BEFORE', '')
    if not before:
        send(webhook, {'content': '연결됐습니다. 앞으로 챌린지 순위가 바뀌면 이 채널에 알려 드립니다.'})
        print('연결 확인 메시지를 보냈습니다.')
        return

    for list_id, name, folder in read_lists():
        message = make_message(list_id, name, read_levels(before, folder), read_levels('HEAD', folder))
        if message:
            send(webhook, message)
        print(f'{name}: {"알림을 보냈습니다" if message else "순위 변동 없음"}')


if __name__ == '__main__':
    main()
