# Muck Challenge List

[The Shitty List](https://tsl.pages.dev/) 템플릿으로 만든 지오메트리 대시 챌린지리스트입니다.
템플릿 사용 조건이므로 사이트 오른쪽 맨 아래의 TheShittyList 표기는 지우지 마세요. (템플릿 제작: Prometheus, Emonadeo)

## 레벨 추가 (관리자 페이지)

https://muckchallengelist.pages.dev/admin/ 에서 관리자 키로 들어갑니다. 키는 이 저장소의 Contents 권한이 Read and write인 GitHub fine-grained token입니다. 키를 저장소나 채팅에 올리지 마세요.

- **관리할 리스트:** 맨 위에서 Muck Challenge List와 Spam Challenge List 중 고칠 리스트를 고릅니다. 레벨, 기록, 순위는 리스트마다 따로 저장됩니다.
- **레벨 추가:** 양식을 붙여넣고 적용합니다.
- **레벨 수정:** 레벨을 고르고 이름, 제작자, 베리파이어, ID, 영상, FPS, Bypass/CBF, 비밀번호를 고칩니다. 순위와 기록은 그대로입니다.
- **기록 등재:** 레벨과 플레이어를 적어 클리어 기록을 넣습니다. 같은 플레이어를 다시 넣으면 기존 기록이 바뀝니다.
- **순위 변경:** 화살표나 숫자로 옮긴 뒤 **순위 저장**을 누릅니다.

## 레벨 추가 (컴퓨터 프로그램)

`tools/레벨 추가.bat`을 더블클릭하고 양식을 채운 뒤 **사이트에 적용**을 누릅니다.

- `placement`에 적은 순위로 들어가고, 그 자리부터 아래 레벨은 한 칸씩 내려갑니다.
- `name on list`는 플레이어 순위에 표시할 이름입니다. 비우면 `verifier`를 씁니다.
- 같은 ID의 레벨을 다시 넣으면 내용을 고치고 새 순위로 옮깁니다. 기록은 유지됩니다.
- 사이트에는 최대 5분쯤 뒤에 나타납니다.
- Python과 GitHub CLI(`gh auth login`)가 필요하고, 저장소를 수정할 권한이 있는 계정이어야 합니다.

사이트는 이 저장소의 `data/all.json`을 읽습니다. `data`의 다른 파일(기록, 운영진)을 직접 고쳤다면, 프로그램으로 레벨을 적용할 때 `all.json`에 함께 반영됩니다.

## 챌린지리스트 여러 개

리스트 목록은 `js/config.js`의 `lists`에 있습니다. 첫 번째 리스트는 `data`, Spam Challenge List는 `data/spam`에 저장됩니다. 새 리스트는 `lists`에 한 줄을 더하고, 그 폴더에 `_list.json`(`[]`)과 `all.json`(`{"levels": []}`)을 만들면 됩니다. 컴퓨터 프로그램은 Muck Challenge List만 고칩니다.

## 디스코드 순위 알림

레벨 추가, 삭제, 순위 변경으로 순위가 바뀌면 디스코드 채널에 글이 올라갑니다. GitHub Actions(`.github/workflows/discord.yml`)가 `tools/discord_notify.py`를 실행하므로 컴퓨터를 켜 둘 필요가 없습니다.

- 채널의 웹후크 주소는 저장소의 Settings → Secrets and variables → Actions에 `DISCORD_WEBHOOK`이라는 이름으로 넣습니다. 이 주소를 아는 사람은 누구나 채널에 글을 쓸 수 있으니 파일이나 채팅에 적지 마세요.
- Actions 탭의 Discord에서 `Run workflow`를 누르면 연결 확인 메시지를 보냅니다.

## Muck Achievements

유저들의 하디스트를 순위대로 보여 주는 별도의 사이트입니다. 포인트는 없고, 한 사람당 하나만 올라갑니다.

- 공개 주소: https://muckachievements.pages.dev/ (관리 창은 `/admin/`)
- 코드는 `achievements` 폴더, 순위는 `achievements/data/list.json`에 있습니다. 관리 창은 Muck Challenge List와 같은 관리자 키를 씁니다.
- 이름, 운영진, 규칙은 `achievements/js/config.js`에서 바꿉니다.
- `data`를 뺀 나머지를 고쳤을 때는 `achievements` 폴더 안의 파일을 zip으로 묶어 Cloudflare의 `muckachievements` 프로젝트에 올리세요.

## 디자인과 설정

이름, 규칙, 점수는 `js/config.js`, 색은 `css/custom.css`, 화면에 나오는 문구(영어·한국어)는 `js/i18n.js`에서 바꿉니다. 처음 방문하면 영어로 보이고, 오른쪽 위에서 언어를 고를 수 있습니다.

## 내 컴퓨터에서 보기

`index.html`을 더블클릭하면 열리지 않습니다. 이 폴더에서 아래 명령을 실행하고 http://localhost:8000 을 여세요.

```
python -m http.server 8000
```

## 사이트 고치기

공개 주소: https://muckchallengelist.pages.dev/

`data`를 뺀 나머지(디자인, 설정, 코드)를 고쳤을 때만 Cloudflare에 다시 올립니다. `index.html`, `list_icon.png`, `_headers`, `admin`, `assets`, `css`, `data`, `js`를 zip으로 묶어 `muckchallengelist` 프로젝트에서 새 배포(Create deployment)로 올리세요.
