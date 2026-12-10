// 원본 property 객체: 색상·크기·문구·배열을 변경하지 않았습니다.
const operationsData = {
  "sectionTitle": "운영 항목 분석",
  "basisButtonLabel": "분석 기준",
  "basisTitle": "분석 기준",
  "basisDetails": "방문 후기에서 언급된 운영 항목을 분류하고, 항목별 긍정/부정 후기 비율과 대표 문제를 집계했어요. 한 후기에서 여러 항목이 언급될 수 있어요.",
  "basisConfirmLabel": "확인",
  "tabHint": "항목을 선택해 자세히 살펴보세요",
  "disclosure": "한 후기에서 여러 운영 항목이 언급될 수 있어 항목별 후기 수의 합은 전체 후기 수와 다릅니다. 세부 문제는 항목별 부정 후기의 대표 문제를 기준으로 분류했습니다.",
  "allLabel": "전체",
  "allCount": 240,
  "topics": [
    {
      "name": "주차",
      "mentionCount": 86,
      "negativeRatio": 44
    },
    {
      "name": "부스",
      "mentionCount": 68,
      "negativeRatio": 31
    },
    {
      "name": "먹거리",
      "mentionCount": 104,
      "negativeRatio": 27
    },
    {
      "name": "대기 줄",
      "mentionCount": 72,
      "negativeRatio": 58
    }
  ],
  "chartTitle": "운영 항목별 부정 비율",
  "chartNote": "각 항목을 언급한 후기 기준 · 막대에 마우스를 올리면 상세 수치가 표시됩니다.",
  "issueTitle": "세부 문제",
  "issueSortNote": "부정 후기 많은 순",
  "issueFootNote": "비중 = 문제 후기 ÷ 해당 항목 언급 후기",
  "showAllLabel": "전체 {count}개 보기",
  "collapseLabel": "접기",
  "initialIssueCount": 5,
  "issues": [
    {
      "topicName": "주차",
      "name": "혼잡·대기",
      "negativeCount": 24,
      "shareRatio": 28,
      "reviews": [
        {
          "source": "인스타그램",
          "sourceId": "@spring_fest_go",
          "date": "2025.05.18",
          "textBefore": "주차장 입구부터 ",
          "highlight": "차가 1시간 넘게 막혀서",
          "textAfter": " 정작 행사 시작 시간에 늦었어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "블로그",
          "sourceId": "소풍일기",
          "date": "2025.05.17",
          "textBefore": "오후에 가니 ",
          "highlight": "주차 대기 줄이 도로까지 이어져",
          "textAfter": " 근처 교통도 마비였습니다.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "구글 리뷰",
          "sourceId": "이**",
          "date": "2025.05.19",
          "textBefore": "만차 표시도 없이 ",
          "highlight": "계속 안으로 들어가라고만",
          "textAfter": " 해서 빙빙 돌았어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        }
      ]
    },
    {
      "topicName": "주차",
      "name": "안내·동선 혼선",
      "negativeCount": 14,
      "shareRatio": 16,
      "reviews": [
        {
          "source": "인스타그램",
          "sourceId": "@daily_minji",
          "date": "2025.05.16",
          "textBefore": "임시 주차장이 어디인지 ",
          "highlight": "표지판이 없어서",
          "textAfter": " 직원에게 세 번이나 물어봤어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "네이버 지도",
          "sourceId": "박**",
          "date": "2025.05.18",
          "textBefore": "셔틀 승강장까지 ",
          "highlight": "동선 안내가 헷갈려서",
          "textAfter": " 한참 걸어 올라갔습니다.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "블로그",
          "sourceId": "주말나들이",
          "date": "2025.05.15",
          "textBefore": "주차 요원마다 ",
          "highlight": "안내가 서로 달라",
          "textAfter": " 반대편으로 두 번 돌았네요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        }
      ]
    },
    {
      "topicName": "대기 줄",
      "name": "입장 줄 정체",
      "negativeCount": 26,
      "shareRatio": 36,
      "reviews": [
        {
          "source": "인스타그램",
          "sourceId": "@fest_mom",
          "date": "2025.05.18",
          "textBefore": "입구 게이트가 ",
          "highlight": "하나만 열려 있어서",
          "textAfter": " 입장까지 50분 걸렸어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "구글 리뷰",
          "sourceId": "최**",
          "date": "2025.05.16",
          "textBefore": "예매자와 현장 구매자 줄이 ",
          "highlight": "섞여 있어",
          "textAfter": " 혼란스러웠습니다.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "블로그",
          "sourceId": "여행노트",
          "date": "2025.05.19",
          "textBefore": "한낮 땡볕에 ",
          "highlight": "그늘 없는 줄에서 한참",
          "textAfter": " 기다렸어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        }
      ]
    },
    {
      "topicName": "대기 줄",
      "name": "줄 안내 미흡",
      "negativeCount": 16,
      "shareRatio": 22,
      "reviews": [
        {
          "source": "네이버 지도",
          "sourceId": "정**",
          "date": "2025.05.17",
          "textBefore": "줄이 어디서 시작하는지 ",
          "highlight": "안내하는 사람이 없어서",
          "textAfter": " 새치기 다툼도 봤어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "인스타그램",
          "sourceId": "@hello_seoyeon",
          "date": "2025.05.19",
          "textBefore": "대기 줄 끝 표지판이 ",
          "highlight": "없어서 계속 헷갈렸고",
          "textAfter": " 직원도 모르더라고요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "구글 리뷰",
          "sourceId": "한**",
          "date": "2025.05.14",
          "textBefore": "예상 대기 시간을 ",
          "highlight": "알려주지 않아",
          "textAfter": " 계속 불안했어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        }
      ]
    },
    {
      "topicName": "먹거리",
      "name": "가격 대비 양",
      "negativeCount": 16,
      "shareRatio": 15,
      "reviews": [
        {
          "source": "블로그",
          "sourceId": "맛집탐방",
          "date": "2025.05.18",
          "textBefore": "떡볶이 한 컵이 ",
          "highlight": "6천원인데 양이 너무 적어서",
          "textAfter": " 놀랐어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "인스타그램",
          "sourceId": "@foodie_jun",
          "date": "2025.05.16",
          "textBefore": "축제 가격이라고 해도 ",
          "highlight": "가격 대비 양이 아쉬웠고",
          "textAfter": " 맛도 평범했어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "네이버 지도",
          "sourceId": "윤**",
          "date": "2025.05.19",
          "textBefore": "음료가 ",
          "highlight": "얼음만 가득",
          "textAfter": "하고 양이 반도 안 되네요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        }
      ]
    },
    {
      "topicName": "부스",
      "name": "체험 대기 시간",
      "negativeCount": 12,
      "shareRatio": 18,
      "reviews": [
        {
          "source": "인스타그램",
          "sourceId": "@kids_day_out",
          "date": "2025.05.17",
          "textBefore": "만들기 체험 부스는 ",
          "highlight": "한 시간 넘게 기다려야",
          "textAfter": " 해서 결국 포기했어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "블로그",
          "sourceId": "아이랑놀기",
          "date": "2025.05.18",
          "textBefore": "아이랑 갔는데 ",
          "highlight": "체험 대기 인원 제한이 없어서",
          "textAfter": " 너무 오래 서 있었어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "구글 리뷰",
          "sourceId": "송**",
          "date": "2025.05.15",
          "textBefore": "인기 부스는 ",
          "highlight": "대기 시간 안내가 전혀 없고",
          "textAfter": " 줄만 길어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        }
      ]
    },
    {
      "topicName": "먹거리",
      "name": "메뉴 품절",
      "negativeCount": 12,
      "shareRatio": 12,
      "reviews": [
        {
          "source": "네이버 지도",
          "sourceId": "강**",
          "date": "2025.05.19",
          "textBefore": "저녁 6시도 안 됐는데 ",
          "highlight": "인기 메뉴가 대부분 품절",
          "textAfter": "이었어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "인스타그램",
          "sourceId": "@yummy_hana",
          "date": "2025.05.17",
          "textBefore": "줄 서서 기다렸더니 ",
          "highlight": "내 차례에 재료 소진",
          "textAfter": "이라고 하더군요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "블로그",
          "sourceId": "먹방일지",
          "date": "2025.05.16",
          "textBefore": "품절 안내가 ",
          "highlight": "메뉴판에 반영되지 않아",
          "textAfter": " 헛걸음했어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        }
      ]
    },
    {
      "topicName": "부스",
      "name": "부스 정보 부족",
      "negativeCount": 9,
      "shareRatio": 13,
      "reviews": [
        {
          "source": "구글 리뷰",
          "sourceId": "오**",
          "date": "2025.05.18",
          "textBefore": "어떤 부스가 있는지 ",
          "highlight": "배치도가 현장에 없어서",
          "textAfter": " 계속 헤맸어요.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "인스타그램",
          "sourceId": "@trip_with_dan",
          "date": "2025.05.16",
          "textBefore": "운영 시간이 부스마다 달라서 ",
          "highlight": "미리 알 방법이 없었어요",
          "textAfter": ".",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        },
        {
          "source": "블로그",
          "sourceId": "축제기록",
          "date": "2025.05.19",
          "textBefore": "체험 비용 안내가 ",
          "highlight": "부스마다 제각각",
          "textAfter": "이라 당황했습니다.",
          "link": {
            "id": null,
            "type": "",
            "label": "",
            "value": ""
          }
        }
      ]
    }
  ],
  "evidenceTitle": "방문 후기 근거",
  "evidenceBadge": "선택한 문제와 연결",
  "evidenceDescriptionFormat": "{topic} 언급 {mentions}건 중 이 문제와 관련된 부정 후기 {negative}건",
  "reviewCountLabel": "대표 후기",
  "sortRelevanceLabel": "관련도순",
  "sortRecentLabel": "최신순",
  "negativeBadgeLabel": "부정",
  "originalLabel": "원문 보기",
  "saveContextLabel": "선택한 개선 과제",
  "saveLabel": "개선 과제로 추가",
  "savedLabel": "개선 과제에 추가됨",
  "saveNote": "연결된 후기 근거와 함께 내 축제 작업실에 저장됩니다.",
  "savedNote": "내 축제 작업실에 저장했어요. 다시 누르면 취소돼요.",
  "accentColor": "#7845C5FF",
  "accentHoverColor": "#6635AFFF",
  "accentSoftColor": "#F5F0FCFF",
  "textColor": "#25282FFF",
  "subTextColor": "#646A76FF",
  "mutedColor": "#8A909BFF",
  "borderColor": "#E5E7ECFF",
  "dividerColor": "#EEF0F3FF",
  "surfaceColor": "#F1F2F5FF",
  "backgroundColor": "#F7F8FAFF",
  "cardColor": "#FFFFFFFF",
  "negativeColor": "#BD713DFF",
  "negativeFillColor": "#DB9A6EFF",
  "negativeSoftColor": "#FCF1E8FF",
  "positiveFillColor": "#ACC6DFFF",
  "highlightBgColor": "#FBECDFFF",
  "highlightTextColor": "#9E5B30FF",
  "tooltipBgColor": "#30343DFF",
  "tooltipTextColor": "#FFFFFFFF",
  "cardRadius": 8,
  "barHeight": 8,
  "cardPadding": 24,
  "cardPaddingMobile": 16,
  "titleFontSize": 15,
  "headingFontSize": 14,
  "bodyFontSize": 12,
  "captionFontSize": 10,
  "titleFontSizeMobile": 14,
  "headingFontSizeMobile": 13,
  "bodyFontSizeMobile": 12,
  "captionFontSizeMobile": 9,
  "paddingTopDesktop": 24,
  "paddingBottomDesktop": 24,
  "paddingLeftDesktop": 0,
  "paddingRightDesktop": 0,
  "paddingTopMobile": 20,
  "paddingBottomMobile": 20,
  "paddingLeftMobile": 0,
  "paddingRightMobile": 0
}

export default operationsData
