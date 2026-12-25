# MuckChallengeList

[The Shitty List](https://tsl.pages.dev/) 템플릿으로 만든 지오메트리 대시 챌린지리스트입니다.
템플릿 사용 조건이므로 사이트 오른쪽의 TheShittyList 표기는 지우지 마세요. (템플릿 제작: Prometheus, Emonadeo)

## 자주 하는 일

| 하고 싶은 일 | 고칠 파일 |
|---|---|
| 사이트 이름, 제출 폼, 디스코드, 규칙, 점수 | `js/config.js` |
| 순위 바꾸기 | `data/_list.json` (위에서부터 1위) |
| 레벨 정보, 기록 | `data/레벨파일.json` |
| 운영진 | `data/_editors.json` |
| 색 | `css/custom.css` 맨 위 |

### 레벨 추가

1. `data/example1.json`을 복사해 `data/mylevel.json`처럼 이름을 바꿉니다. 파일 이름은 영어와 숫자를 권장합니다.
2. 내용을 고칩니다. `verification`에는 유튜브 주소를 넣습니다.
3. `data/_list.json`의 원하는 순위 자리에 `"mylevel"`을 넣습니다. `.json`은 빼고 적습니다.

### 기록 추가

레벨 파일의 `records` 안에 넣습니다. 모바일이면 `"mobile": true`를 추가합니다.

```json
{ "user": "닉네임", "link": "영상 주소", "percent": 100, "hz": 240 }
```

항목 사이에는 쉼표가 있어야 하고, 마지막 항목 뒤에는 없어야 합니다.

운영진 `role`: `owner`, `admin`, `helper`, `trial`, `dev`

## 내 컴퓨터에서 보기

`index.html`을 더블클릭하면 열리지 않습니다. 이 폴더에서 아래 명령을 실행하고 http://localhost:8000 을 여세요.

```
python -m http.server 8000
```

## 사이트 고치기

공개 주소: https://muckchallengelist.pages.dev/

파일을 고친 뒤 `index.html`, `list_icon.png`, `assets`, `css`, `data`, `js`를 zip으로 묶어 Cloudflare의 `muckchallengelist` 프로젝트에서 새 배포(Create deployment)로 올립니다. GitHub에서 고친 내용은 이 주소에 자동으로 반영되지 않습니다.
