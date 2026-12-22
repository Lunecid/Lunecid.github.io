---
# owner 2026-12-20: 최종본 석사 학위논문(2026-12-18 인준, 표제지 "2027년 2월"). 한국어로 쓴 논문이라 국문·영문 제목이 모두
# 논문에 인쇄된 공식 제목이다(국문: 표제지와 국문 요약 쪽, 영문: 영문 Abstract 쪽). 인준지(서명·날인)는 싣지 않는다.
title: "A Study on Defining and Predicting Engagement Value Based on Win Probability Change in League of Legends"
titleKo: "리그 오브 레전드에서 승리 확률 변화에 기반한 교전 가치 정의 및 예측에 관한 연구"
language: "ko"
shortTitle:
  ko: "석사 학위논문: 교전 가치의 정의와 예측"
  en: "M.S. thesis: defining and predicting engagement value"
# 소속: 국문 요약 쪽("부산대학교 데이터사이언스전문대학원 데이터사이언스학과")과 영문 Abstract 쪽(세 줄) 그대로.
authors:
  - { name: "Seongeun Baek", nameKo: "백성은", me: true, affiliation: ["Department of Data Science", "Graduate School of Data Science", "Pusan National University"], affiliationKo: ["부산대학교 데이터사이언스전문대학원 데이터사이언스학과"] }
venue: "M.S. thesis, Graduate School of Data Science, Pusan National University"
venueKo: "부산대학교 데이터사이언스전문대학원 석사 학위논문"
venueShort: "M.S. thesis"
venueShortKo: "석사 학위논문"
# 학위 수여 연도(표제지 "2027년 2월"). 심사 위원회 인준은 2026-12-18이다.
year: 2027
format: "Thesis"
status: "accepted"
# 지도교수는 표제지에 인쇄돼 있다(연구 페이지 소개 문장에도 있다). 심사 위원 명단은 싣지 않는다.
presentation:
  ko: "지도교수 권준호 · 2026.12.18 인준 · 2027년 2월 학위 수여 예정"
  en: "Advisor: Prof. Joonho Kwon · approved Dec 18, 2026 · degree expected Feb 2027"
statusNote:
  ko: "학위 수여 뒤 도서관 등록 예정"
  en: "To be deposited in the library after the degree"
doi: null
# owner 2026-12-20: PDF는 올리지 않는다(초록과 서지 정보만; 공식 링크는 도서관 등록 뒤).
pdf: null
# 논문은 코드를 요청 시 제공한다고 적는다(공개 저장소 없음).
code: null
caseStudy: "/research/ms-thesis-engagement-value/"
# 국문 요약·영문 Abstract와 그림 1.2에서만 옮겼다. owner 2026-12-11의 규칙대로 tldr = 게임 버전(교전, 판세, 한타),
# tldrData = 일반 버전(결과 척도가 없는 사건의 가치를 승리 확률 변화로 정의하고 그 한계까지 잰다는 함의; 요약 셋째 문단).
tldr:
  ko: "리그 오브 레전드의 공개 경기 기록에서 시간 14초·반경 2,000 이내로 이어진 킬 묶음을 교전으로 정의하고, 교전 전후 승리 확률의 변화로 교전 가치를 정했습니다. 한국 상위 솔로 랭크 209,999경기(교전 652,286개)에서 첫 킬 10초 전 상태로 교전 가치의 방향을 예측한 LightGBM은 판세(승리 확률·경기 시간)만 쓰는 기준 모델을 AUC 0.680 대 0.617로 앞섰지만, 대규모 한타에서는 기준 모델을 넘지 못했고 다음 시즌 규칙 개편 뒤에는 승리 확률 모델부터 무너졌습니다."
  en: "Defines an engagement in League of Legends public match records as kills linked within 14 seconds and 2,000 units, and its value as the change in win probability across it. On 209,999 high-tier Korean solo-queue matches (652,286 engagements), LightGBM predicting the direction of that value from the state 10 seconds before the first kill beats a baseline using only win probability and game time (AUC 0.680 vs. 0.617), but not in full teamfights, and the next season’s rule changes break the win-probability model itself."
tldrData:
  ko: "기록에 결과 척도가 없는 사건(게임의 교전)의 가치를 사건 전후 추정 승리 확률의 변화로 정의하고, 그 방향을 사건 직전 상태로 예측했습니다. 공개 경기 기록 209,999경기(교전 652,286개)에서 상세 상태는 판세(승리 확률·경기 시간)만 쓰는 기준 모델을 AUC 0.680 대 0.617로 앞섰지만, 사건이 없는 위약 구간에서 이득이 더 컸고 다음 시즌의 분포 이동에서는 승리 확률 모델부터 무너졌습니다. 관측된 이득을 모두 사건 고유의 신호로 돌리기는 어렵다는 점까지 함께 보고했습니다."
  en: "Defines the value of an event that records give no outcome measure for (an engagement in a game) as the change in estimated win probability across it, and predicts its direction from the state just before. On 209,999 public match records (652,286 engagements), detailed states beat a baseline using only win probability and game time (AUC 0.680 vs. 0.617), yet windows without the event showed larger gains and the next season’s distribution shift broke the win-probability model itself, so not all of the observed gain can be credited to the event."
bibtex: |
  @mastersthesis{baek2027engagementvalue,
    author   = {Baek, Seongeun},
    title    = {A Study on Defining and Predicting Engagement Value Based on Win Probability Change in {League of Legends}},
    school   = {Graduate School of Data Science, Pusan National University},
    type     = {M.S. thesis},
    year     = {2027},
    month    = feb,
    language = {Korean},
    note     = {In Korean}
  }
# 영문 Abstract 쪽 그대로, 세 문단(빈 줄로 나눈다). 줄 끝에서 끊긴 "post-hoc", "solo-queue"의 하이픈은 본문 표기대로 살렸다.
abstract: >-
  Engagements are pivotal turning points in League of Legends, yet public telemetry
  specifies neither their boundaries nor their outcomes. Prior work focuses on match
  outcomes or post-hoc action valuation, leaving unclear how much pre-engagement
  states improve directional prediction over macro state (win probability and game
  time). Using public API data alone, this thesis defines engagements as kill
  clusters within 14 seconds and 2,000 units and establishes engagement value as the
  blue-team win-probability shift from a cross-fitted team-set neural network.
  Across 652,286 engagements from 209,999 high-tier Korean solo-queue matches split
  chronologically, models predicting outcome direction 10 seconds before the first
  kill are compared against a macro-state baseline.

  The direction of engagement value agrees across six win-probability models in
  93.5–94.7% of engagements, matches kill advantage in 87.2% of engagements with
  unequal kills, and identifies directions aligned with subsequent objective control
  even in kill-tied engagements. On the test data, LightGBM outperforms the
  macro-state baseline (AUC 0.680 vs. 0.617; Brier score 0.2254 vs. 0.2392). Adding
  player-position features raises AUC from 0.655 to 0.675, and while the Brier gain
  over the baseline decays with frame age, it persists across subsequent same-season
  patches, the kill-advantage label, and boundary-constant perturbations.

  Coarse public telemetry also imposes clear boundaries. Detailed states fail to
  beat the baseline in full teamfights, and next-season rule changes induce
  covariate shift that collapses the upstream win-probability model. Larger gains in
  matched kill-free placebo windows further caution against attributing the edge
  solely to engagement-specific signals. This framework aids esports analytics,
  post-game review, and commentary in surfacing decisive or unexpected engagements,
  though inference remains model-based and limited to occurred engagements in 2025
  high-tier Korean solo-queue matches.
# 국문 요약 쪽 그대로, 세 문단. 줄 끝에서 끊긴 "무너뜨린다", "해설에서"는 이어 붙였고, 가운뎃점(·) 양옆은 붙여 쓴다
# (조판 간격일 뿐 같은 요약의 "승리 확률·경기 시간", "패치·킬 우위 라벨·경계 상수"처럼 띄어 쓰지 않는다).
abstractKo: >-
  리그 오브 레전드에서 교전은 승패가 갈리는 분기점이지만, 공개 기록에는 경계도 결과
  척도도 없다. 기존 연구도 경기 승패나 개별 행동 평가에 머물러, 교전 직전 상태가
  판세(승리 확률·경기 시간)보다 결과 방향을 얼마나 더 잘 설명하는지는 밝혀지지 않았다.
  본 논문은 공개 API 데이터만으로 14초·반경 2,000 킬 군집을 교전으로 정의하고, 교차
  적합된 팀 집합 신경망의 승리 확률 변화량으로 교전 가치를 정립한다. 한국 상위 솔로
  랭크 209,999경기(교전 652,286개)를 패치순으로 나누어, 첫 킬 10초 전 시점의 상세 상태로
  교전 가치의 방향을 예측하는 모델을 판세 기준 모델과 대조한다.

  교전 가치의 방향은 여섯 승리 확률 모델 간 93.5–94.7% 일치한다. 양 팀 킬 수가 다른
  교전의 87.2%에서 킬 우위와 같은 방향을 가리키며, 킬 동률 교전에서도 후속 목표물 확보와
  부합하는 방향을 가려낸다. 시험 자료에서 LightGBM은 AUC 0.680 대 0.617, Brier 점수
  0.2254 대 0.2392로 판세 기준 모델을 앞선다. 선수 위치 입력을 추가하면 AUC가 0.655에서
  0.675로 높아지며, 기준 대비 이득은 프레임 나이에 따라 감쇠하되 같은 시즌 후속
  패치·킬 우위 라벨·경계 상수 변경에서도 유지된다.

  반면 공개 기록 분석의 성립 경계도 분명히 드러난다. 대규모 한타에서는 기준 모델을 넘지
  못하며, 다음 시즌 규칙 개편은 분포 이동을 일으켜 상류 승리 확률 모델을 무너뜨린다.
  킬 없는 위약 구간의 이득이 더 크게 나타난 점은 관측된 이득 전체를 교전 고유 신호로만
  돌리기 어렵다는 한계를 시사한다. 본 틀은 e스포츠 분석과 복기·해설에서 결정적·이변
  교전을 선별하는 데 유용하나, 모델 기반 척도와 2025 시즌 한국 상위 솔로 랭크의 발생
  교전에 한정된다.
# 영문 Keywords 줄과 국문 주요어 줄 그대로.
keywords: ["League of Legends", "esports analytics", "engagement value", "win probability", "engagement outcome prediction", "public API data"]
keywordsRunIn: "Keywords"
keywordsKo:
  runIn: "주요어"
  items: ["리그 오브 레전드", "e스포츠 분석", "교전 가치", "승리 확률", "교전 결과 예측", "공개 API 데이터"]
# 표지: 논문 그림 1.2(scripts/import-assets.mjs ms-thesis-research-flow, 최종본 PDF 19쪽에서 그림만 잘라냄). 그림 1.1은
# Riot의 지도 이미지라 쓰지 않는다. 그림의 글자는 한국어다.
thumbnail:
  src: "../../assets/research/ms-thesis/research-flow.webp"
  alt: "Figure 1.2 of the thesis (labels in Korean), the research questions and the analysis steps by chapter. Chapter 3: match records (states every minute, events at the time they occur; 209,999 Korean-server solo-ranked matches), then finding engagements (kills linked within 14 seconds and a radius of 2,000, with the prediction time 10 seconds before). Chapter 4, RQ1, defining the outcome: engagement value, the change in the blue team’s win probability over the outcome window. Chapter 5, RQ2a, baseline and comparison: direction prediction, comparing a prediction model with a baseline model that uses only win probability and game time on the same engagements. Chapter 5, RQ2b, position inputs and the limits of prediction: analysing the prediction model by inputs, engagements and patches — whether position inputs are used (models with and without them), when the gain shrinks (by frame age and participant count), and the scope (the fixed model applied to later patches of the same and the next season)."
  altKo: "논문 그림 1.2, 연구 질문과 장별 분석 단계. 3장: 경기 기록(상태는 1분마다, 사건은 발생 시각에; 한국 서버 솔로 랭크 209,999경기)에서 교전 찾기(시간 14초, 반경 2,000 이내로 연결된 킬의 묶음, 예측 시점은 그 10초 전). 4장·RQ1 결과의 정의: 교전 가치, 결과 구간 동안 블루 팀 승리 확률의 변화. 5장·RQ2a 기준과 비교: 방향 예측, 같은 교전에서 예측 모델과 승리 확률과 경기 시간만 쓰는 기준 모델을 비교. 5장·RQ2b 위치 입력과 예측의 한계: 입력, 교전, 패치를 나누어 예측 모델을 점검 — 위치 입력이 쓰이는가(위치 입력을 제외한 모델과 포함한 모델 비교), 언제 이득이 감소하는가(프레임 나이와 참여 인원별 기준 대비 이득), 적용 범위(고정한 모델을 같은 시즌과 다음 시즌의 이후 패치에 적용)."
highlight: false
facts:
  # 요약과 초록의 수, 인준일은 presentation과 같다(news 2026-12-18).
  matches: { ko: "209,999", en: "209,999" }
  engagements: { ko: "652,286", en: "652,286" }
  approved: { ko: "2026.12.18", en: "Dec 18, 2026" }
---
