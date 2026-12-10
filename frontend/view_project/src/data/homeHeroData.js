// 식스샵 property 원본 값입니다. 문구·색상·크기·여백을 보존합니다.
const homeHeroData = {
  "eyebrowText": "축제 기획·운영자를 위한 데이터 분석",
  "title": "방문객의 경험을,\n다음 기획의 근거로.",
  "description": "방문 후기에서 안전·혼잡과 운영 이슈를 확인하고,\n공식 문서와 대조해 근거 있는 제안과 운영계획을 준비하세요.",
  "primaryButtonLabel": "축제 분석 시작하기",
  "primaryLink": {
    "id": null,
    "type": "url",
    "label": "축제 분석 시작하기",
    "value": "#analysis-preview"
  },
  "showPrimaryArrow": true,
  "secondaryButtonLabel": "내 축제 작업실",
  "secondaryLink": {
    "id": null,
    "type": "url",
    "label": "내 축제 작업실",
    "value": "?screen=SCR_04"
  },
  "paddingTopDesktop": 39,
  "paddingBottomDesktop": 36,
  "paddingLeftDesktop": 0,
  "paddingRightDesktop": 0,
  "paddingTopMobile": 28,
  "paddingBottomMobile": 30,
  "paddingLeftMobile": 0,
  "paddingRightMobile": 0,
  "columnGapDesktop": 64,
  "columnGapTablet": 32,
  "copyTopSpacingDesktop": 24,
  "copyTopSpacingMobile": 14,
  "eyebrowSizeDesktop": 12,
  "eyebrowSizeMobile": 11,
  "titleSizeDesktop": 40,
  "titleSizeTablet": 35,
  "titleSizeMobile": 28,
  "descriptionSizeDesktop": 14,
  "descriptionSizeMobile": 13,
  "buttonRadius": 6,
  "buttonFontSizeDesktop": 13,
  "buttonFontSizeMobile": 12,
  "buttonPaddingInlineDesktop": 18,
  "buttonPaddingInlineTablet": 12,
  "buttonPaddingInlineMobile": 13,
  "buttonGapDesktop": 10,
  "buttonGapTablet": 8,
  "buttonGapMobile": 8,
  "buttonsTopSpacingDesktop": 20,
  "buttonsTopSpacingMobile": 18,
  "primaryColor": "#7845C5FF",
  "primaryHoverColor": "#6635AFFF",
  "primaryButtonTextColor": "#FFFFFFFF",
  "textColor": "#25282FFF",
  "secondaryTextColor": "#646A76FF",
  "secondaryButtonBgColor": "#FFFFFFFF",
  "secondaryButtonBorderColor": "#E5E7ECFF",
  "secondaryButtonHoverBgColor": "#FCFAFFFF",
  "secondaryButtonHoverBorderColor": "#C8B4E4FF"
}

export default homeHeroData

// 원본 CSS가 사용하는 설정 키만 CSS 변수로 전달합니다.
export const pixelKeys = ["paddingTopDesktop","paddingRightDesktop","paddingBottomDesktop","paddingLeftDesktop","columnGapDesktop","eyebrowSizeDesktop","titleSizeDesktop","copyTopSpacingDesktop","descriptionSizeDesktop","buttonGapDesktop","buttonsTopSpacingDesktop","buttonPaddingInlineDesktop","buttonRadius","buttonFontSizeDesktop","columnGapTablet","titleSizeTablet","buttonGapTablet","buttonPaddingInlineTablet","paddingTopMobile","paddingRightMobile","paddingBottomMobile","paddingLeftMobile","eyebrowSizeMobile","titleSizeMobile","copyTopSpacingMobile","descriptionSizeMobile","buttonsTopSpacingMobile","buttonGapMobile","buttonPaddingInlineMobile","buttonFontSizeMobile"]
export const colorKeys = ["textColor","primaryColor","secondaryTextColor","primaryButtonTextColor","primaryHoverColor","secondaryButtonBgColor","secondaryButtonBorderColor","secondaryButtonHoverBgColor","secondaryButtonHoverBorderColor"]

