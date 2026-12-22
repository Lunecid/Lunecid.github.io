---
title: "Which Pairs Does AUC Compare? The Evaluation Unit Changes Design Conclusions in Battle-Royale Elimination Prediction"
# 국문 제목 없음: 논문에 공식 국문 제목이 없다(titleKo를 지어 붙이지 않는다).
# 기록 페이지 기술 근거 링크와 카드 제목에 쓰는 짧은 제목.
shortTitle:
  ko: "배틀로얄 탈락 예측의 평가 단위"
  en: "Evaluation units in battle-royale elimination prediction"
# affiliation: 카메라레디(ACM SAC '27)의 저자 블록 그대로, 한 줄에 한 요소, 이메일은 넣지 않는다(논문 페이지, D-15).
# owner 2026-12-10: ACM SAC 2027 정규 논문(구두 발표)으로 채택.
authors:
  - { name: "Seongeun Baek", nameKo: "백성은", me: true, affiliation: ["Major in Data Science Convergence", "Pusan National University", "South Korea"] }
  - { name: "Joonho Kwon", nameKo: "권준호", me: false, affiliation: ["Department of Data Science", "Pusan National University", "South Korea"] }
venue: "ACM/SIGAPP Symposium on Applied Computing (SAC 2027)"
venueShort: "ACM SAC 2027"
year: 2027
format: "Oral"
status: "accepted"
# 학회 일정(SAC 2027: 2027.04.05–09, 대한민국 광주). 아직 발표 전이므로 상태 줄과 PDF는 "예정"으로 적는다.
presentedAt: { venue: "Gwangju, Republic of Korea", start: "2027-04-05", end: "2027-04-09" }
presentation:
  ko: "구두 발표 예정 · 대한민국 광주 · 2027.04.05–09"
  en: "Oral presentation (upcoming) · Gwangju, Republic of Korea · Apr 5–9, 2027"
# ACM이 정한 DOI(10.1145/3863959.3873329)는 아직 doi.org에 등록되지 않았다(2026-12-10 확인: 404). 등록되면 doi를 넣고,
# 그때 CC BY 4.0 카메라레디 PDF를 올릴 수 있다(spec §8: PDF는 DOI가 있을 때만).
statusNote:
  ko: "게재 예정(ACM SAC '27 프로시딩)"
  en: "To appear in the proceedings of ACM SAC '27"
doi: null
pdf: null
# owner 2026-12-11: 논문이 적는 코드 저장소(PUBG_Lab, MIT, 2026-12-04 공개 정리본)를 "홈페이지에 추가하고 연결하자".
# 카드·논문 페이지·이력서의 Code 링크가 여기를 가리키고, /projects/의 GitHub 목록도 이 저장소를 싣는다(src/data/github-repos.ts).
code: "https://github.com/Lunecid/PUBG_Lab"
caseStudy: "/research/sac-2027-evaluation-units/"
# owner 2026-12-11: "논문이 일반버전에서 강조해야할 점(일반화된 함의)와 게임버전에서 강조해야할 점을 나눠서 설명 분화".
# tldr = 게임 버전(PUBG 경기 리뷰: 분석가가 비교하는 쌍, 한 경기 안에서 입력이 손실보다 컸다 — 초록, 8.1절, 9절),
# tldrData = 일반 버전(그룹을 합친 AUC가 그룹 안 결정이 쓰지 않는 능력을 보상한다; 분해는 기저 위험이 다른 그룹 일반에
# 적용되지만 실증은 게임 하나 — 초록, 8.1절 "Three questions for other tasks", 9절 "other grouped tasks remain to be tested").
tldr:
  ko: "PUBG 경기 리뷰에서 분석가는 한 경기의 생존 팀들을 단계가 끝나는 시점에 비교하지만, 탈락 예측 모델은 보통 여러 경기의 팀을 합쳐 평가합니다. 같은 경기 안에서 AUC를 재면 교차 엔트로피와 팀 간 어텐션의 이득은 0.003 이하로 줄고, 자기장·이동·경쟁 입력의 이득(0.016)은 그대로 남았습니다. 한 경기 안의 팀 순위에는 손실 함수보다 입력이 더 크게 작용했습니다."
  en: "In PUBG match review, analysts compare the surviving teams of one match at the end of a phase, yet elimination predictors are usually evaluated on teams pooled across matches. Measured within matches, the gains from cross-entropy and from attention across teams shrink to 0.003 AUC or less, while zone, movement and competition inputs keep their 0.016 gain: within a match, the inputs mattered more than the loss."
tldrData:
  ko: "여러 그룹의 구성원에게 점수를 매기는 모델을 그룹을 합친 AUC로 평가하면, 한 그룹 안의 결정에는 쓰이지 않는 그룹 간 구별 능력까지 보상하게 됩니다. 배틀로얄 경기 데이터에서 손실 함수와 모델 구조의 우위는 그룹(경기) 안에서 AUC 0.003 이하로 줄었고, 입력의 이득은 두 기준 모두에서 유지됐습니다. 결정이 그룹 안에서 내려진다면 그룹 안 AUC를 함께 보고해야 합니다. 이 분해는 병동의 환자, 검색어별 항목처럼 기저 위험이 다른 그룹에도 적용되며, 실증은 게임 하나에서 했습니다."
  en: "When a model scores the members of many groups, an AUC pooled across groups also rewards telling groups apart, which a decision within one group does not use. On battle-royale match data, the advantages of a loss and of a model structure shrank to 0.003 AUC or less within groups (matches), while input gains held on both. When decisions are made within groups, within-group AUC should be reported beside the pooled one. The decomposition applies to any groups that differ in base risk, such as the patients of a ward or the items for a query; the evidence comes from one game."
bibtex: |
  @inproceedings{baek2027whichpairs,
    author    = {Baek, Seongeun and Kwon, Joonho},
    title     = {Which Pairs Does {AUC} Compare? The Evaluation Unit Changes Design Conclusions in Battle-Royale Elimination Prediction},
    booktitle = {Proceedings of the 42nd ACM/SIGAPP Symposium on Applied Computing (SAC '27)},
    year      = {2027},
    month     = apr,
    address   = {Gwangju, Republic of Korea},
    publisher = {ACM},
    numpages  = {10},
    note      = {To appear}
  }
# 카메라레디의 초록 그대로(줄 끝에서 끊긴 "cross-entropy"의 하이픈은 본문 표기대로 살렸다).
abstract: >-
  What an AUC rewards depends on which pairs it compares. When a model scores
  members of many groups, an AUC pooled across groups also rewards telling groups
  apart, which a decision within one group does not use. We measure this in
  battle-royale match review: analysts compare a match’s surviving teams at a phase
  boundary (phase end), but evaluation usually pools teams across matches per phase
  (in PUBG, under 3% of pairs share a match). Cox-type losses compare an eliminated
  team only with its match’s survivors and get no direct signal for a match’s risk
  level; cross-entropy does. With inputs, network, and horizon matched,
  cross-entropy’s advantage over Cox is 0.008 AUC larger within phases than within
  matches (95% CI 0.004–0.012; nine cohorts of matches, hypotheses recorded
  beforehand). It is 0.006–0.009 within phases and 0.003 or less within matches. A
  logistic loss that conditions out each match’s risk level loses the same
  advantage. Attention across teams adds 0.011 AUC within phases but 0.001 within
  matches, whereas zone, movement, and competition inputs add 0.016 on both. For
  review, differences are small: under one percentage point in eliminations caught
  among the three riskiest teams. Such models should also be evaluated within the
  groups a decision concerns.
abstractKo: >-
  AUC가 무엇을 보상하는지는 어떤 쌍을 비교하느냐에 달려 있다. 모델이 여러 그룹의
  구성원에게 점수를 매길 때, 그룹을 합쳐 계산한 AUC는 그룹 사이를 구별하는 능력까지
  보상하지만, 한 그룹 안에서 내리는 결정은 그 능력을 쓰지 않는다. 이 차이를 배틀로얄 경기
  리뷰에서 측정한다. 분석가는 한 경기의 생존 팀들을 단계 경계(단계 종료 시점)에서 비교하지만,
  평가는 보통 단계마다 여러 경기의 팀을 합친다(PUBG에서는 같은 경기에 속한 쌍이 3% 미만이다).
  Cox형 손실은 탈락한 팀을 같은 경기의 생존 팀하고만 비교하므로 경기의 위험 수준에 대한
  직접적인 신호를 받지 못하지만, 교차 엔트로피는 그 신호를 받는다. 입력, 네트워크, 예측
  구간을 맞추면, Cox 대비 교차 엔트로피의 우위는 경기 안보다 단계 안에서 AUC 0.008 더
  크다(95% CI 0.004–0.012; 경기 코호트 9개, 가설은 미리 기록). 그 우위는 단계 안에서
  0.006–0.009이고 경기 안에서는 0.003 이하다. 각 경기의 위험 수준을 조건화로 제거한
  로지스틱 손실은 같은 우위를 잃는다. 팀 간 어텐션은 단계 안에서 AUC 0.011을 더하지만 경기
  안에서는 0.001에 그치고, 자기장·이동·경쟁 입력은 두 단위 모두에서 0.016을 더한다. 리뷰
  관점에서는 차이가 작아, 위험이 가장 높은 세 팀 안에 잡히는 탈락의 비율이 1%포인트도
  달라지지 않는다. 이런 모델은 결정이 다루는 그룹 안에서도 평가해야 한다.
# 카메라레디의 Keywords 블록 그대로(논문 페이지의 "Index Terms—" 자리).
keywords: ["landmark prediction", "evaluation metrics", "survival analysis", "spatiotemporal telemetry", "esports analytics"]
# 표지: 논문 그림 1(scripts/import-assets.mjs sac-running-example, 카메라레디 2쪽에서 그림만 잘라냄).
thumbnail:
  src: "../../assets/research/sac-2027/running-example.webp"
  alt: "Figure 1 of the paper. A: two matches at one phase, each with one team eliminated next phase and one survivor; every pair is in the right order. B: adding 0.30 to every score of match A keeps the order within each match but puts match A's survivor above match B's eliminated team, a wrong order across matches. C: a risk-set (Cox-type) loss compares eliminated teams only with survivors of their match and does not change; cross-entropy compares probabilities with labels and changes, so it learns the match's risk level."
  altKo: "논문 그림 1. A: 한 단계에 있는 두 경기에 각각 다음 단계에 탈락하는 팀과 살아남는 팀이 하나씩 있고, 모든 쌍의 순서가 맞습니다. B: 경기 A의 모든 점수에 0.30을 더하면 같은 경기 안의 순서는 그대로지만 경기 A의 생존 팀이 경기 B의 탈락 팀보다 위로 올라가, 경기 사이의 순서가 틀립니다. C: 위험 집합(Cox형) 손실은 탈락 팀을 같은 경기의 생존 팀하고만 비교해 변하지 않고, 교차 엔트로피는 확률을 라벨과 비교해 변하므로 경기의 위험 수준을 배웁니다."
highlight: false
card:
  tags: [ml, stats]
  tools: [Python, scikit-learn]
facts:
  # 논문 표 1: 코호트 12개의 합계(경기 13,948, 팀-단계 샘플 817,766). 합산 비교는 그중 주 분석 코호트 11개(6절).
  matches: { ko: "13,948", en: "13,948" }
  samples: { ko: "817,766", en: "817,766" }
  cohorts: { ko: "12", en: "12" }
  primaryCohorts: { ko: "11", en: "11" }
  # 초록과 요약: 같은 경기 안에서 잰 교차 엔트로피·팀 간 어텐션의 이득은 AUC 0.003 이하.
  lossGain: { ko: "0.003", en: "0.003" }
# 작업 기간과 팀 줄(성장 기록): 논문 자체 필드가 아니다. owner 2026-12-11: "작업 기간은 논문에 나온 게임 패치버전부터 논문
# 제출일까지, 혼자 진행함". 시작은 논문 3.1절의 첫 게임 버전 40.2(참고문헌 [17] PUBG PC 패치 노트: 2026년 3월 10일), 끝은
# EasyChair 제출 확인 메일(SAC 2027 submission 479, 2026-10-11 수신)이다. 지도교수는 공저자로 지도했다(solo: 혼자 수행).
work:
  period: { start: '2026-03', end: '2026-10' }
  team:
    ko: 단독 수행 · 지도교수 공저
    en: Solo work · advisor as co-author
  solo: true
---
