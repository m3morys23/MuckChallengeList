import { config } from './config.js';
import { round, score } from './score.js';

/**
 * 데이터 주소. 앞에서부터 시도합니다.
 * 1. GitHub: 레벨 추가 프로그램이 고치는 최신 데이터
 * 2. 사이트에 함께 올린 사본: GitHub에 접속할 수 없을 때만 사용
 */
const sources = (dir) => [
    `https://raw.githubusercontent.com/m3morys23/MuckChallengeList/main/${dir}/all.json`,
    `${dir}/all.json`,
];

const bundles = {};

function fetchBundle({ dir }) {
    bundles[dir] ??= loadBundle(dir);
    return bundles[dir];
}

async function loadBundle(dir) {
    for (const url of sources(dir)) {
        try {
            const result = await fetch(url, { cache: 'no-cache' });
            if (result.ok) {
                return await result.json();
            }
        } catch {
            // 다음 주소를 시도
        }
    }
    console.error('Failed to load list.');
    return null;
}

/** 레벨마다 [레벨, 오류] 형태로 돌려줍니다. */
export async function fetchList(from) {
    const data = await fetchBundle(from);
    return (
        data?.levels.map((level) => [
            {
                ...level,
                records: [...level.records].sort(
                    (a, b) => b.percent - a.percent,
                ),
            },
            null,
        ]) ?? null
    );
}

/** 운영진은 모든 리스트가 함께 씁니다. */
export async function fetchEditors() {
    return (await fetchBundle(config.lists[0]))?.editors ?? null;
}

export async function fetchLeaderboard(from) {
    const list = await fetchList(from);
    if (!list) {
        return [[], ['_list']];
    }

    const scoreMap = {};
    const errs = [];
    list.forEach(([level, err], rank) => {
        if (err) {
            errs.push(err);
            return;
        }

        // Verification (listName: 순위에 표시할 플레이어 이름)
        const player = level.listName || level.verifier;
        const verifier = Object.keys(scoreMap).find(
            (u) => u.toLowerCase() === player.toLowerCase(),
        ) || player;
        scoreMap[verifier] ??= {
            verified: [],
            completed: [],
            progressed: [],
        };
        const { verified } = scoreMap[verifier];
        verified.push({
            rank: rank + 1,
            level: level.name,
            score: score(rank + 1, 100, level.percentToQualify),
            link: level.verification,
        });

        // Records
        level.records.forEach((record) => {
            const user = Object.keys(scoreMap).find(
                (u) => u.toLowerCase() === record.user.toLowerCase(),
            ) || record.user;
            scoreMap[user] ??= {
                verified: [],
                completed: [],
                progressed: [],
            };
            const { completed, progressed } = scoreMap[user];
            if (record.percent === 100) {
                completed.push({
                    rank: rank + 1,
                    level: level.name,
                    score: score(rank + 1, 100, level.percentToQualify),
                    link: record.link,
                });
                return;
            }

            progressed.push({
                rank: rank + 1,
                level: level.name,
                percent: record.percent,
                score: score(rank + 1, record.percent, level.percentToQualify),
                link: record.link,
            });
        });
    });

    // Wrap in extra Object containing the user and total score
    const res = Object.entries(scoreMap).map(([user, scores]) => {
        const { verified, completed, progressed } = scores;
        const total = [verified, completed, progressed]
            .flat()
            .reduce((prev, cur) => prev + cur.score, 0);

        return {
            user,
            total: round(total),
            ...scores,
        };
    });

    // Sort by total score
    return [res.sort((a, b) => b.total - a.total), errs];
}
