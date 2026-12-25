import { config } from './config.js';

/** 반올림할 소수 자릿수 */
const scale = 2;

/**
 * 순위와 달성 퍼센트로 점수를 계산합니다.
 * 1위는 topScore, 마지막 순위는 bottomScore이고 그 사이는 일정한 비율로 줄어듭니다.
 * 100% 미만 기록은 퍼센트에 비례한 점수에서 1/3을 추가로 뺍니다.
 */
export function score(rank, percent, minPercent) {
    const { listSize, topScore, bottomScore } = config;
    if (rank > listSize || percent < minPercent) {
        return 0;
    }

    const position = listSize > 1 ? (rank - 1) / (listSize - 1) : 0;
    const full = topScore * Math.pow(bottomScore / topScore, position);
    if (percent >= 100) {
        return round(full);
    }

    const progress = (percent - (minPercent - 1)) / (100 - (minPercent - 1));
    return round((full * progress * 2) / 3);
}

export function round(num) {
    return Number(num.toFixed(scale));
}
