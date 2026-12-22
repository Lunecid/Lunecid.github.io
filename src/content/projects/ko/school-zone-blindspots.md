---
title: '사각지대를 예측하다'
summary: '부산 도로망 전체에서 어린이 보행자 사고 위험을 예측하고, 위험도는 높지만 보호구역으로 지정되지 않은 곳을 찾았습니다.'
period:
  start: '2025-05'
  end: '2025-07'
org: '부산광역시 · 2025 Big Data 활용 대회(DX CHALLENGE)'
type: '경진대회'
team: '4인 팀'
role: '문제 정의와 분석 방향을 주도했고, 공공데이터 수집·QGIS 공간 매핑·피처 구축, XGBoost 학습과 공간 교차검증 설계, 히트맵 시각화와 발표자료 제작을 맡았습니다.'
tools: ['Python', 'QGIS', 'XGBoost', 'scikit-learn', 'Google Colab']
tags: ['공간 분석', '머신러닝', '공공데이터']
award:
  name: '최우수상(부산광역시장상)'
  org: '부산광역시'
  date: '2025-07-11'
  certificate: 'busan-mayor-award'
cover:
  src: '../../../assets/projects/school-zone-blindspots/risk-heatmap.webp'
  alt: '부산 전역 도로 지점의 어린이 보행자 사고 예측 확률 히트맵. 색은 예측 사고 확률(청록 낮음 → 빨강·검정 높음), 빨간 점은 실제 사고 지점입니다.'
  label: 'RISK HEATMAP'
  # P-07 F-042: the alt's first sentence and the legend of the marks this picture shows (no new fact).
  caption:
    ko: '부산 전역 도로 지점의 어린이 보행자 사고 예측 확률 히트맵. 색: 예측 사고 확률(청록 낮음 → 빨강·검정 높음) · 빨간 점: 실제 사고 지점 · 배경 지도 © OpenStreetMap 기여자.'
    en: 'Heatmap of predicted child-pedestrian accident probability across Busan road points. Colour: predicted accident probability (teal low → red/black high) · red dots: recorded accidents · base map © OpenStreetMap contributors.'
figures:
  - src: '../../../assets/projects/school-zone-blindspots/spatial-cv-blocks.webp'
    alt: '부산 전역의 분석 지점을 투영 좌표(EPSG:5186, m) X축 순으로 10개 지리 블록으로 나눠 색으로 구분한 산점도. 축은 경도·위도가 아니라 미터 단위 투영 좌표입니다.'
    caption: '공간 교차검증에 쓴 10개 지리 블록. 같은 블록의 지점은 학습과 검증 중 한쪽에만 들어갑니다. 축은 투영 좌표(EPSG:5186, m)입니다.'
    inlineAfter: '그림 1'
  - src: '../../../assets/projects/school-zone-blindspots/false-positive-areas.webp'
    alt: '부산 전역 위양성 히트맵. 색: 예측 사고 확률(청록 낮음 → 빨강·검정 높음). 빨간 점: 실제 사고 지점. 사고 기록은 없지만 고위험으로 예측된 지역이 붉게 보입니다.'
    caption: '사고 기록은 없지만 모델이 고위험으로 본 지역. 색: 예측 사고 확률(청록 낮음 → 빨강·검정 높음) · 빨간 점: 실제 사고 지점 · 배경 지도 © OpenStreetMap 기여자.'
    inlineAfter: '그림 2'
  - src: '../../../assets/projects/school-zone-blindspots/gupo-existing-zone.webp'
    alt: '구포동 일대 히트맵. 색: 예측 사고 확률(청록 낮음 → 빨강·검정 높음). 분홍 선: 기존 어린이 보호구역이 고위험 지역과 겹칩니다.'
    caption: '구포동: 이미 보호구역인 곳을 모델도 고위험으로 평가했습니다. 색: 예측 사고 확률(청록 낮음 → 빨강·검정 높음) · 분홍 선: 기존 어린이 보호구역 · 배경 지도 © OpenStreetMap 기여자.'
    inlineAfter: '그림 3'
  - src: '../../../assets/projects/school-zone-blindspots/yeonsan-unprotected.webp'
    alt: '연산동 일대 히트맵. 색: 예측 사고 확률(청록 낮음 → 빨강·검정 높음). 분홍 선 보호구역은 거의 없습니다.'
    caption: '연산동: 위험도는 높지만 보호구역이 거의 없는 곳. 색: 예측 사고 확률(청록 낮음 → 빨강·검정 높음) · 분홍 선: 기존 어린이 보호구역 · 배경 지도 © OpenStreetMap 기여자.'
    inlineAfter: '그림 4'
links:
  github: 'https://github.com/Lunecid/busan-school-zone-blindspots'
  report: 'https://github.com/Lunecid/busan-school-zone-blindspots/blob/main/docs/report.pdf'
  slides: 'https://github.com/Lunecid/busan-school-zone-blindspots/blob/main/docs/presentation.pdf'
audience:
  game: '게임으로 옮기면, 이탈 예측에서 "떠날 것 같지만 아직 남아 있는" 플레이어를 오류가 아니라 먼저 살펴볼 대상 목록으로 읽는 것과 같은 구조입니다.'
  research: '부산 도로망 위 30m마다 둔 약 24만 개 지점에 두 가지 반경(300m·50m)의 피처 32개를 만들고, 10개 지리 블록으로 나눈 공간 교차검증으로 XGBoost를 평가했습니다. 사고 기록은 없지만 고위험으로 예측된 지점은 오류로 버리지 않고 보호구역 지정 여부로 나눠, 보호구역이 아닌 곳을 정책 사각지대 후보로 정리했습니다.'
status: 'published'
facts:
  points: { ko: '240,064', en: '240,064' }
  positives: { ko: '61,848', en: '61,848' }
  sources: { ko: '16', en: '16' }
  features: { ko: '32', en: '32' }
  blocks: { ko: '10', en: '10' }
  recall: { ko: '0.87', en: '0.87' }
  precision: { ko: '0.62', en: '0.62' }
  f1: { ko: '0.72', en: '0.72' }
# DS-6: the general case study's key-figures band (every number a fact above; labels are fragments of this body).
keyFigures:
  - { value: '{fact.points}', unit: '개 지점', label: '중 {fact.positives}개에 사고 라벨', bar: [positives, points] }
  - { label: '공공데이터', value: '{fact.sources}', unit: '종', labelFirst: true }
  - { label: '피처', value: '{fact.features}', unit: '개', labelFirst: true }
  - { value: '{fact.blocks}', unit: '개', label: '지리 블록' }
metrics:
  title: '공간 블록 교차검증'
  label: '공간 블록 교차검증에서 사고 지역의 재현율은 0.87, 정밀도는 0.62, F1은 0.72였습니다.'
  rows:
    - { key: '재현율', fact: recall }
    - { key: '정밀도', fact: precision }
    - { key: 'F1', fact: f1, highlight: true }
---

## 질문

어린이 보행자 교통사고의 약 94%는 어린이 보호구역 밖에서 일어납니다(한국도로교통공단 TAAS). 학교를 중심으로 지정한 보호구역이 학원·놀이터·편의점으로 이어지는 아이들의 실제 동선을 다 담지 못하기 때문입니다.

그래서 질문을 두 단계로 세웠습니다. 부산에서 아이들이 실제로 다치는 도로는 어디인가. 그리고 그중 보호구역으로 지정되지 않은 곳은 어디인가. 선행연구는 대부분 서울·수도권을 다뤘는데, 부산은 경사가 급한 산지 지형과 구도심·신도시가 섞인 도로 구조를 가지고 있어 지형과 도로 특성을 변수로 직접 넣은 모델이 필요했습니다.

## 데이터

- **어린이 관련 시설**: 어린이집, 유치원·초등학교, 학원·교습소 (어린이집 정보공개포털, 부산광역시교육청, 부산 Big-데이터웨이브)
- **교통 환경**: 횡단보도, 신호등, 버스정류장, 교차로, 지하철역, 도로중심선, 인도 (부산 Big-데이터웨이브, 국토정보플랫폼)
- **지역 특성**: 0–14세 생활인구(부산 데이터 오픈랩), 용도지역(V-World), 등고선, 기존 어린이 보호구역(국토정보플랫폼)
- **사고**: 2020–2024년 어린이 보행자 교통사고 위치. TAAS 지도에서 좌표를 직접 옮겨 적었고, 아파트 단지·주차장 안처럼 도로와 닿지 않는 사고는 뺐습니다.

모두 공공데이터 16종입니다. 도로중심선 위 30m마다 분석 지점을 두어 부산 전역에서 약 24만 개 지점을 만들었습니다. 원본 데이터는 각 기관의 이용 조건에 따라 공개 저장소에 넣지 않았습니다. 지도 그림의 배경 지도는 [OpenStreetMap](https://www.openstreetmap.org/copyright)입니다.

## 방법

1. **왜 30m인가.** 서울 보행 사고를 분석한 선행연구(L-function·KDE)에서 사고 군집이 뚜렷해지는 최소 거리가 30–35m였습니다. 이 결과를 따라 도로망 위 30m마다 지점을 두었습니다.
2. **두 가지 반경으로 피처 만들기.** 보호구역 지정 범위인 300m 안에서는 어린이 인구·시설·토지이용 같은 생활권 변수를, 운전자가 보행자를 보고 피할 수 있는 50m 안에서는 신호등·횡단보도·교차로 같은 교통환경 변수를 모았습니다. 등고선으로 5m 해상도 지형 모델(DEM)을 만들어 지점마다 경사도도 붙였습니다. 피처는 모두 32개입니다.
3. **모델.** 변수끼리 상관이 높은 공간 데이터라서, 다중공선성과 결측에 강하고 변수 중요도를 볼 수 있는 XGBoost를 골랐습니다. 라벨은 각 지점 반경 300m 안에서 어린이 보행자 사고가 났는지 여부입니다. 240,064개 지점 중 61,848개에 사고 라벨이 붙은 불균형 데이터라 `scale_pos_weight`로 소수 클래스에 가중치를 줬습니다.
4. **공간 교차검증.** 가까운 지점끼리는 서로 닮아서(공간 자기상관) 무작위로 나누면 성능이 부풀려집니다. 부산을 10개 지리 블록으로 나누고, 같은 블록은 학습과 검증 중 한쪽에만 들어가게 했습니다(`StratifiedGroupKFold`, 그림 1). 모든 지점의 확률은 그 지점을 학습에 쓰지 않은 모델이 낸 값(Out-of-Fold)입니다.
5. **판정 기준.** 어린이 사고는 한 건만 나도 비용이 크다고 보고, 놓치는 사고를 줄이기 위해 판정 기준을 0.5에서 0.45로 낮췄습니다.

## 결과

모델은 실제 사고가 난 지역을 대부분 찾아냈습니다. 공간 블록 교차검증에서 사고 지역의 재현율은 0.87, 정밀도는 0.62, F1은 0.72였습니다. 놓치는 사고를 줄이는 쪽을 택했기 때문에, 위험하다고 예측했지만 아직 사고 기록이 없는 지점도 함께 늘었습니다(그림 2). 히트맵에서 색은 예측 사고 확률(청록 낮음 → 빨강·검정 높음)입니다. 부산 전역 지도의 빨간 점은 실제 사고 지점이고, 구포동과 연산동 지도의 분홍 선은 기존 어린이 보호구역입니다.

이 위양성 지점을 오류로 버리지 않고 두 갈래로 나눠 다시 봤습니다.

- **이미 보호구역인 고위험 지역**(구포동·감만동): 모델의 평가가 기존 지정의 타당성을 뒷받침합니다(그림 3).
- **보호구역이 아닌 고위험 지역**(연산동·우1동·문현동 등): 예방 조치가 닿지 않는 정책 사각지대 후보입니다(그림 4).

팀이 장전동·사직동·구포동·감만동·연산동을 직접 현장답사해 도로 구조와 시설 밀집도를 확인했습니다. 이 분석으로 2025 Big Data 활용 대회 빅데이터 분석 부문 최우수상(부산광역시장상)을 받았습니다.

## 기획자·PM 관점

이 모델의 쓸모는 정답률보다 "다음에 어디를 볼지"를 정해 준다는 데 있습니다. 위험하다고 예측됐지만 아직 사고가 없는 곳은 현장조사 우선순위가 되고, 우선순위가 높은 구간은 사고가 나기 전에 임시 보호구역 지정이나 과속방지턱·횡단보도·보행자 신호 보강을 검토할 수 있습니다. 도시가 바뀌면 위험 지역도 바뀌므로, 최신 데이터로 주기적으로 다시 학습해 목록을 갱신하는 운영 방식도 함께 제안했습니다.

## 내 역할과 기여

4인 팀에서 다음을 맡았습니다.

- **분석 방향**: "보호구역 밖에서 나는 사고"라는 문제 정의와 분석 방향 설정을 주도했습니다.
- **데이터 수집·전처리**: 공공데이터를 모으고 QGIS로 공간 매핑을 한 뒤, 30m 지점과 두 가지 반경의 피처를 만들었습니다.
- **모델링**: XGBoost 학습과 공간 교차검증을 설계했습니다.
- **시각화·발표**: 사고 확률 히트맵을 만들고 발표자료를 작성했습니다.

## 배운 점

- **위양성은 가설입니다.** 모델의 구조적 오분류일 수도 있어서 현장조사와 전문가 검토로 확인해야 합니다. 현장답사를 한 이유이기도 합니다.
- **상관이지 인과가 아닙니다.** 시설 밀도나 도로 폭을 사고의 직접 원인으로 읽으면 안 됩니다.
- **예측력만큼 설명력이 필요합니다.** 변수 중요도만으로는 지점별 위험 요인을 설명하기 어려웠습니다. 다음에는 SHAP로 지점별 요인을 나누고, 등하교·학원 시간처럼 시간대별 위험을 따로 모델링해 보고 싶습니다.
- **검증 방식이 결론을 바꿉니다.** 공간 데이터는 무작위 분할 대신 지리 블록 단위로 나눠야 성능을 부풀리지 않습니다.
