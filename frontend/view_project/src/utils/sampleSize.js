// 비율을 그대로 읽기 어려운 작은 표본의 기준. 화면 전체에서 같은 값을 쓴다.
export const SMALL_SAMPLE_THRESHOLD = 30

export function isSmallSample(count) {
  const n = Number(count)
  return n > 0 && n < SMALL_SAMPLE_THRESHOLD
}

export const SMALL_SAMPLE_LABEL = '표본 적음'
export const smallSampleTitle = count => `${count}문장뿐이라 비율이 크게 흔들릴 수 있습니다. (${SMALL_SAMPLE_THRESHOLD}문장 미만)`
