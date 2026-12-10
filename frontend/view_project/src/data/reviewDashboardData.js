// 하단 블록의 원본 property. 위쪽 운영 항목 데이터와 별개입니다.
const data = {
  "title": "별빛축제 후기 분석",
  "description": "방문 후기에서 개선이 필요한 문제와 근거를 찾아보세요.",
  "festivalName": "가상 별빛축제",
  "periodFullLabel": "전체 수집 기간",
  "periodFullRange": "2025.10.17–10.26",
  "periodEventLabel": "축제 운영 기간",
  "periodEventRange": "2025.10.17–10.19",
  "totalFull": 240,
  "negativeFull": 156,
  "totalEvent": 180,
  "negativeEvent": 119,
  "categories": [
    {
      "topicKey": "parking",
      "name": "주차",
      "total": 86,
      "negative": 74,
      "eventTotal": 66,
      "eventNegative": 57
    },
    {
      "topicKey": "booth",
      "name": "부스",
      "total": 68,
      "negative": 36,
      "eventTotal": 52,
      "eventNegative": 28
    },
    {
      "topicKey": "food",
      "name": "먹거리",
      "total": 104,
      "negative": 39,
      "eventTotal": 80,
      "eventNegative": 31
    },
    {
      "topicKey": "queue",
      "name": "대기 줄",
      "total": 72,
      "negative": 51,
      "eventTotal": 54,
      "eventNegative": 39
    }
  ],
  "issues": [
    {
      "topicKey": "parking",
      "name": "혼잡·대기",
      "count": 38,
      "eventCount": 29,
      "reviews": [
        {
          "source": "공개 블로그",
          "date": "2025.10.18",
          "before": "축제는 좋았는데 입구부터 차가 밀렸어요. ",
          "highlight": "주차장에 들어가는 데만 40분 넘게 기다렸습니다.",
          "after": " 아이들과 함께라 더 힘들었네요."
        },
        {
          "source": "지도 리뷰",
          "date": "2025.10.19",
          "before": "공연 시작 전에 도착했는데도 ",
          "highlight": "주차 진입 줄이 길어서 첫 공연을 놓쳤어요.",
          "after": " 시간대별로 차량을 분산하면 좋겠어요."
        },
        {
          "source": "공개 커뮤니티",
          "date": "2025.10.17",
          "before": "나올 때 차가 한꺼번에 몰려 ",
          "highlight": "출차하는 데 30분 이상 걸렸어요.",
          "after": " 출구를 나누거나 현장 안내가 있으면 좋겠습니다."
        }
      ]
    },
    {
      "topicKey": "parking",
      "name": "공간 부족",
      "count": 24,
      "eventCount": 19,
      "reviews": [
        {
          "source": "공개 블로그",
          "date": "2025.10.18",
          "before": "토요일 저녁에 방문했는데 ",
          "highlight": "주차장이 이미 만차여서 주변을 세 바퀴 돌았어요.",
          "after": " 결국 멀리 주차하고 걸어왔습니다."
        },
        {
          "source": "지도 리뷰",
          "date": "2025.10.19",
          "before": "가족 단위 방문객이 많았는데 ",
          "highlight": "행사 규모에 비해 주차 공간이 너무 적었어요.",
          "after": " 임시 주차장을 더 확보하면 좋겠어요."
        },
        {
          "source": "공개 커뮤니티",
          "date": "2025.10.17",
          "before": "행사장은 즐거웠지만 ",
          "highlight": "차를 댈 곳이 없어 축제장에서 한참 떨어진 곳에 주차했어요.",
          "after": " 셔틀버스가 있으면 편하겠습니다."
        }
      ]
    },
    {
      "topicKey": "parking",
      "name": "안내 부족",
      "count": 12,
      "eventCount": 9,
      "reviews": [
        {
          "source": "공개 블로그",
          "date": "2025.10.18",
          "before": "처음 방문해서 길을 잘 몰랐는데 ",
          "highlight": "임시 주차장 위치를 알리는 표지판을 찾기 어려웠어요.",
          "after": " 입구부터 안내가 필요해요."
        },
        {
          "source": "지도 리뷰",
          "date": "2025.10.19",
          "before": "주차장이 만차라고만 해서 ",
          "highlight": "다른 주차장으로 어디로 가야 하는지 알 수 없었어요.",
          "after": " 지도 안내가 있으면 좋겠네요."
        },
        {
          "source": "공개 커뮤니티",
          "date": "2025.10.17",
          "before": "차량 통제 구간이 있었지만 ",
          "highlight": "진입할 수 있는 방향에 대한 사전 안내가 없었어요.",
          "after": " 길을 돌아서 왔습니다."
        }
      ]
    },
    {
      "topicKey": "booth",
      "name": "혼잡·대기",
      "count": 18,
      "eventCount": 14,
      "reviews": [
        {
          "source": "공개 블로그",
          "date": "2025.10.18",
          "before": "만들기 체험이 재미있어 보였는데 ",
          "highlight": "부스 앞 대기 시간이 길어서 참여하지 못했어요.",
          "after": " 예약이나 번호표가 있으면 좋겠어요."
        },
        {
          "source": "지도 리뷰",
          "date": "2025.10.19",
          "before": "인기 체험 부스에 사람이 몰려 ",
          "highlight": "얼마나 기다려야 하는지 모른 채 계속 서 있었어요.",
          "after": " 예상 시간을 표시해 주세요."
        },
        {
          "source": "공개 커뮤니티",
          "date": "2025.10.17",
          "before": "체험은 만족했지만 ",
          "highlight": "현장 접수 줄과 체험 대기 줄이 섞여 많이 혼잡했어요.",
          "after": " 동선을 분리해 주세요."
        }
      ]
    },
    {
      "topicKey": "booth",
      "name": "안내 부족",
      "count": 11,
      "eventCount": 8,
      "reviews": [
        {
          "source": "공개 블로그",
          "date": "2025.10.18",
          "before": "부스가 다양해서 좋았지만 ",
          "highlight": "어떤 체험을 하는 곳인지 앞에서 알기 어려웠어요.",
          "after": " 안내판이 있으면 좋겠습니다."
        },
        {
          "source": "지도 리뷰",
          "date": "2025.10.19",
          "before": "체험을 하려고 갔는데 ",
          "highlight": "접수가 이미 끝났다는 안내를 줄을 선 뒤에 들었어요.",
          "after": " 마감 안내를 잘 보이게 해 주세요."
        },
        {
          "source": "공개 커뮤니티",
          "date": "2025.10.17",
          "before": "축제 지도를 받기는 했지만 ",
          "highlight": "지도와 실제 부스 번호가 달라 원하는 곳을 찾기 어려웠어요.",
          "after": " 안내를 통일하면 좋겠어요."
        }
      ]
    },
    {
      "topicKey": "booth",
      "name": "공간 부족",
      "count": 7,
      "eventCount": 6,
      "reviews": [
        {
          "source": "공개 블로그",
          "date": "2025.10.18",
          "before": "아이와 체험하려고 갔는데 ",
          "highlight": "부스 안 공간이 좁아서 함께 앉기 어려웠어요.",
          "after": " 가족 체험 공간이 더 넓으면 좋겠어요."
        },
        {
          "source": "지도 리뷰",
          "date": "2025.10.19",
          "before": "체험 부스 사이가 좁고 ",
          "highlight": "유모차가 지나갈 공간이 부족했어요.",
          "after": " 통로를 넓혀 주시면 좋겠습니다."
        },
        {
          "source": "공개 커뮤니티",
          "date": "2025.10.17",
          "before": "공예 체험 자체는 좋았지만 ",
          "highlight": "참여 인원에 비해 테이블이 너무 적었어요.",
          "after": " 운영 규모를 늘려 주세요."
        }
      ]
    },
    {
      "topicKey": "food",
      "name": "혼잡·대기",
      "count": 19,
      "eventCount": 15,
      "reviews": [
        {
          "source": "공개 블로그",
          "date": "2025.10.18",
          "before": "저녁 시간에 먹거리를 사려고 했는데 ",
          "highlight": "주문하고 받기까지 30분 이상 기다렸어요.",
          "after": " 인기 메뉴는 준비 수량을 늘리면 좋겠어요."
        },
        {
          "source": "지도 리뷰",
          "date": "2025.10.19",
          "before": "음식은 맛있었지만 ",
          "highlight": "주문 줄과 수령 줄이 겹쳐 누가 먼저인지 알기 어려웠어요.",
          "after": " 줄을 따로 운영해 주세요."
        },
        {
          "source": "공개 커뮤니티",
          "date": "2025.10.17",
          "before": "아이들이 배고파했는데 ",
          "highlight": "음식 부스마다 대기가 길어서 식사 시간을 놓쳤어요.",
          "after": " 판매 부스가 더 있으면 좋겠네요."
        }
      ]
    },
    {
      "topicKey": "food",
      "name": "가격 부담",
      "count": 12,
      "eventCount": 10,
      "reviews": [
        {
          "source": "공개 블로그",
          "date": "2025.10.18",
          "before": "축제 분위기는 좋았는데 ",
          "highlight": "음식 양에 비해 가격이 높게 느껴졌어요.",
          "after": " 가족이 같이 먹기에는 부담이 있었네요."
        },
        {
          "source": "지도 리뷰",
          "date": "2025.10.19",
          "before": "여러 메뉴를 맛보고 싶었지만 ",
          "highlight": "간단한 간식도 가격이 꽤 높아서 선뜻 사기 어려웠어요.",
          "after": " 작은 용량의 메뉴도 있으면 좋겠어요."
        },
        {
          "source": "공개 커뮤니티",
          "date": "2025.10.17",
          "before": "주문하기 전에 ",
          "highlight": "가격표가 잘 보이지 않아 결제할 때 생각보다 비싸 놀랐어요.",
          "after": " 메뉴와 가격을 눈에 잘 띄게 해 주세요."
        }
      ]
    },
    {
      "topicKey": "food",
      "name": "위생 관리",
      "count": 8,
      "eventCount": 6,
      "reviews": [
        {
          "source": "공개 블로그",
          "date": "2025.10.18",
          "before": "음식을 먹으려고 자리를 찾는데 ",
          "highlight": "식탁에 음식물과 쓰레기가 그대로 남아 있었어요.",
          "after": " 수시로 정리해 주시면 좋겠습니다."
        },
        {
          "source": "지도 리뷰",
          "date": "2025.10.19",
          "before": "먹거리 구역을 이용했는데 ",
          "highlight": "쓰레기통이 가득 차 주변에 쓰레기가 쌓였어요.",
          "after": " 수거 횟수를 늘려 주세요."
        },
        {
          "source": "공개 커뮤니티",
          "date": "2025.10.17",
          "before": "간식을 먹은 뒤 손을 씻고 싶었지만 ",
          "highlight": "먹거리 구역 근처에 손 씻는 곳이 없어 불편했어요.",
          "after": " 위생 시설 안내가 필요합니다."
        }
      ]
    },
    {
      "topicKey": "queue",
      "name": "혼잡·대기",
      "count": 28,
      "eventCount": 22,
      "reviews": [
        {
          "source": "공개 블로그",
          "date": "2025.10.18",
          "before": "입장할 때 확인 절차가 길어져 ",
          "highlight": "매표소 앞에서 30분 넘게 줄을 섰어요.",
          "after": " 사전 예매 전용 줄이 있으면 좋겠어요."
        },
        {
          "source": "지도 리뷰",
          "date": "2025.10.19",
          "before": "공연장에 입장하려는 사람이 몰려 ",
          "highlight": "대기 줄이 통로까지 이어져 이동하기 힘들었어요.",
          "after": " 인원 분산이 필요해 보여요."
        },
        {
          "source": "공개 커뮤니티",
          "date": "2025.10.17",
          "before": "인기 프로그램마다 ",
          "highlight": "줄이 너무 길어 여러 체험을 포기했어요.",
          "after": " 시간별 예약 제도를 고려해 주세요."
        }
      ]
    },
    {
      "topicKey": "queue",
      "name": "안내 부족",
      "count": 15,
      "eventCount": 11,
      "reviews": [
        {
          "source": "공개 블로그",
          "date": "2025.10.18",
          "before": "줄이 여러 개였는데 ",
          "highlight": "어떤 프로그램을 기다리는 줄인지 표시가 없어 헷갈렸어요.",
          "after": " 안내판을 세워 주세요."
        },
        {
          "source": "지도 리뷰",
          "date": "2025.10.19",
          "before": "공연장 앞에서 기다렸지만 ",
          "highlight": "입장 가능한 시간과 예상 대기 시간이 안내되지 않았어요.",
          "after": " 방송 안내라도 있으면 좋겠어요."
        },
        {
          "source": "공개 커뮤니티",
          "date": "2025.10.17",
          "before": "한참 서 있다가 ",
          "highlight": "대기 줄의 시작점이 다른 곳이라는 말을 들었어요.",
          "after": " 직원 안내가 더 필요합니다."
        }
      ]
    },
    {
      "topicKey": "queue",
      "name": "공간 부족",
      "count": 8,
      "eventCount": 6,
      "reviews": [
        {
          "source": "공개 블로그",
          "date": "2025.10.18",
          "before": "대기하는 사람들이 많았는데 ",
          "highlight": "줄을 설 공간이 좁아 통행하는 사람과 계속 부딪혔어요.",
          "after": " 대기 구역을 따로 만들어 주세요."
        },
        {
          "source": "지도 리뷰",
          "date": "2025.10.19",
          "before": "날씨가 더웠지만 ",
          "highlight": "기다리는 구역에 그늘이나 잠깐 쉴 공간이 없었어요.",
          "after": " 어르신들이 특히 힘들어하셨어요."
        },
        {
          "source": "공개 커뮤니티",
          "date": "2025.10.17",
          "before": "유모차를 끌고 줄에 섰는데 ",
          "highlight": "대기 동선이 너무 좁아 방향을 바꾸기도 어려웠어요.",
          "after": " 이동 약자를 배려하면 좋겠습니다."
        }
      ]
    }
  ],
  "guideNote": "모든 후기와 수치는 가상 예시입니다. 분석 기간은 전체 수집 기간과 축제 운영 기간을 선택할 수 있으며, 선택에 따라 예시 집계가 달라집니다.",
  "basisNote": "모든 수치는 가상 집계입니다.",
  "reviewDetailNote": "이 후기는 서비스 흐름을 보여 주기 위해 작성한 가상 예시입니다. 표시된 출처는 예시 분류이며 실제 외부 원문에 연결되지 않습니다.",
  "footerNote": "모든 축제명과 후기는 서비스 이해를 위한 가상 데이터입니다.",
  "lastUpdated": "2025.10.27 09:30",
  "primaryColor": "#7845C5FF",
  "primarySoftColor": "#F5F0FCFF",
  "textColor": "#25282FFF",
  "subTextColor": "#646A76FF",
  "mutedColor": "#8A909BFF",
  "borderColor": "#E5E7ECFF",
  "backgroundColor": "#F7F8FAFF",
  "cardColor": "#FFFFFFFF",
  "accentColor": "#BD713DFF",
  "accentSoftColor": "#FCF1E8FF",
  "highlightBackgroundColor": "#FBECDFFF",
  "highlightTextColor": "#9E5B30FF",
  "titleFontSizeDesktop": 24,
  "titleFontSizeMobile": 20,
  "bodyFontSizeDesktop": 14,
  "bodyFontSizeMobile": 13,
  "cardRadius": 10,
  "cardPaddingDesktop": 24,
  "cardPaddingMobile": 16,
  "sectionGapDesktop": 20,
  "sectionGapMobile": 14,
  "paddingTopDesktop": 40,
  "paddingBottomDesktop": 40,
  "paddingLeftDesktop": 0,
  "paddingRightDesktop": 0,
  "paddingTopMobile": 24,
  "paddingBottomMobile": 24,
  "paddingLeftMobile": 0,
  "paddingRightMobile": 0
}
export default data
