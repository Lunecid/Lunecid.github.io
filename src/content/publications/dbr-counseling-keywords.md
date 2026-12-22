---
# owner 2026-12-20: 데이타베이스연구(Database Research) 게재 확정 논문, 권·호 미정. 한국어로 쓴 논문이라 국문·영문 제목이
# 모두 논문에 인쇄된 공식 제목이다(language: ko — 한국어 페이지는 국문 제목을, 영어 페이지는 영문 제목에 "(in Korean)"을 단다).
title: "Group-Level Keyword Selection and Multidimensional Lexical Structure Analysis of Korean Child Counseling Utterances"
titleKo: "아동 상담 발화의 집단별 특징어 선정과 다차원 어휘 구조 분석"
language: "ko"
shortTitle:
  ko: "아동 상담 발화의 집단별 특징어"
  en: "Group-level keywords in child counseling utterances"
# affiliationKo: 논문 1쪽 각주의 소속 그대로(직위 "석사과정", "교수, 교신저자"는 싣지 않는다). 논문은 소속을 국문으로만
# 적으므로, affiliation(영문)은 같은 학과의 영문 명칭을 소유자의 석사 학위논문 영문 초록 쪽이 적은 대로 쓴다.
authors:
  - { name: "Seongeun Baek", nameKo: "백성은", me: true, affiliation: ["Department of Data Science", "Graduate School of Data Science", "Pusan National University"], affiliationKo: ["부산대학교 데이터사이언스전문대학원 데이터사이언스학과"] }
  - { name: "Joonho Kwon", nameKo: "권준호", me: false, affiliation: ["Department of Data Science", "Graduate School of Data Science", "Pusan National University"], affiliationKo: ["부산대학교 데이터사이언스전문대학원 데이터사이언스학과"] }
# 학술지 등록명은 "데이타베이스연구"(영문 Database Research, 한국정보과학회, pISSN 1598-9798). 논문 참고문헌은 이 학술지를
# "데이터베이스 연구"로 적지만, 사이트는 등록명을 쓴다.
venue: "Database Research"
venueKo: "데이타베이스연구"
venueShort: "Database Research"
venueShortKo: "데이타베이스연구"
# 권·호가 정해지기 전이라 연도는 게재 확정 연도다. 권·호·쪽·DOI가 정해지면 year, bibtex, doi를 고친다.
year: 2026
format: "Journal"
status: "accepted"
statusNote:
  ko: "데이타베이스연구 게재 예정"
  en: "To appear in Database Research"
doi: null
# owner 2026-12-20: PDF는 올리지 않는다(초록과 서지 정보만; 공식 링크는 권·호가 정해진 뒤).
pdf: null
# 논문은 코드 저장소를 적지 않는다. owner 2026-12-20: 관련 저장소(Child_Abuse)는 계속 숨긴다(src/data/github-repos.ts).
code: null
caseStudy: "/research/dbr-counseling-keywords/"
# 초록, 3.1절(AI 허브 「아동·청소년 상담데이터」 학습용 2,876건), 그림 1, 6절에서만 옮겼다. 논문 6절이 밝히듯 집단별 어휘
# 차이는 개별 아동을 판단하거나 선별하는 도구가 아니므로, 요약도 집단 비교로만 적는다.
tldr:
  ko: "공개 아동 상담 기록(학습용 2,876건)의 일상생활 응답에서 한 학대의심 유형을 나머지 전체와 비교해 특징어를 고르면, 상위 단어 중 일부는 다른 유형의 기록에서 오히려 더 흔했습니다. 특징어 선정에 전체 어휘의 대응분석과 집단별 사용 비율 대조를 결합해, 각 특징어가 학대 의심 여부의 차이를 반영하는지 의심 유형 간 차이를 반영하는지 구분했습니다."
  en: "In public child counseling records (2,876 training records), comparing one suspected maltreatment type with all the others ranks some keywords highly that are more common in another type’s records. Combining keyword selection with correspondence analysis of the full vocabulary and each group’s usage rates separates the keywords that reflect whether maltreatment was suspected from those that reflect differences among suspected types."
bibtex: |
  @article{baek2026groupkeywords,
    author   = {Baek, Seongeun and Kwon, Joonho},
    title    = {Group-Level Keyword Selection and Multidimensional Lexical Structure Analysis of {Korean} Child Counseling Utterances},
    journal  = {Database Research},
    year     = {2026},
    language = {Korean},
    note     = {In Korean. To appear}
  }
# 논문 2쪽 영문 Abstract 그대로.
abstract: >-
  Grouping child counseling records by the type of maltreatment counselors suspect
  reveals keywords, or words that stand out for each type. The method used in prior
  research identifies words used more frequently in one group than in another. When
  several groups are pooled for comparison, however, it can be difficult to tell
  which groups account for a word’s prominence. We propose a framework to identify
  the group contrast each keyword reflects. Using children’s responses about daily
  life in the training records, we compared records for one suspected type with all
  remaining records. Some highly ranked keywords for that type appeared in a larger
  proportion of records for another type. We combined keyword selection with
  correspondence analysis of the full vocabulary and examined the proportion of
  records containing each word across groups. The words more common in another
  group primarily reflected whether counselors suspected maltreatment, while other
  words on the same list reflected differences among suspected types. This framework
  thus enables a structural distinction between keyword lists driven by expressions
  shared across suspected types and those driven by type-specific vocabulary.
# 논문 1쪽 국문 요약 그대로(줄바꿈은 모두 띄어쓰기 자리였다).
abstractKo: >-
  상담사가 의심한 학대 유형에 따라 아동 상담 기록을 나누면 유형별로 두드러지는 단어, 곧
  특징어를 찾을 수 있다. 선행연구에서 사용한 방법으로는 두 집단의 어휘를 비교해 어느
  단어가 한쪽에서 더 자주 쓰이는지 알 수 있지만, 여러 집단을 한데 묶으면 어느 집단과의
  차이가 큰지 파악하기 어렵다. 이에 본 연구는 각 특징어가 어떤 집단 간 차이를 반영하는지
  밝히는 분석 틀을 제안한다. 학습용 상담 기록에서 일상생활에 관한 아동의 응답을 분석한
  결과, 한 유형을 나머지 전체와 비교했을 때 상위에 오른 특징어 중 일부는 다른 유형의
  기록에서 오히려 더 흔했다. 특징어 선정 결과에 전체 어휘의 대응분석을 결합하고 집단별
  사용 비율을 대조하자, 이들 단어는 주로 학대 의심 여부에 따른 차이를, 같은 목록의 다른
  단어는 의심 유형 간 차이를 보여 주었다. 이 틀은 특정 유형의 특징어 목록이 여러 의심
  유형에 공통된 표현 중심인지 유형 고유의 표현 중심인지 구조적으로 판별하게 해 준다.
# 논문의 Keywords 줄과 주제어 줄 그대로.
keywords: ["child counseling utterances", "keyword analysis", "Korean morphological analysis", "correspondence analysis", "suspected maltreatment types"]
keywordsRunIn: "Keywords"
keywordsKo:
  runIn: "주제어"
  items: ["아동 상담 발화", "특징어 분석", "한국어 형태소 분석", "대응분석", "학대의심 유형"]
# 표지: 논문 그림 1(scripts/import-assets.mjs dbr-method-flow, 최종본 6쪽에서 그림만 잘라냄). 그림의 글자는 한국어다.
thumbnail:
  src: "../../assets/research/dbr/method-flow.webp"
  alt: "Figure 1 of the paper (labels in Korean). Within the analysis scope (2,876 training records, 14 daily-life items, single-type classification into five groups), counseling records (children’s responses and the counselor’s assessment of the suspected maltreatment type) are preprocessed (selecting children’s responses, morphological analysis, group assignment) into shared vocabulary data (record × word, group × word, each group’s usage rate). Group-level keyword selection (one group against the other four) and correspondence analysis of the full vocabulary (five groups × 1,450 words, the group differences summarized on four axes) are linked word by word, leading to a per-word interpretation (differences by whether maltreatment is suspected, differences among suspected types) and a per-list comparison (the share of keywords reflecting each difference). A bottom row covers validation and release: evaluating the keyword lists, 360 validation records, and release criteria."
  altKo: "논문 그림 1. 분석 범위(학습 기록 2,876건, 일상생활 14개 항목, 단일 유형 분류·5개 집단)에서 상담 기록(아동 응답, 상담사가 평가한 학대의심 유형)을 자료 전처리(아동 응답 선별, 형태소 분석, 집단 배정)해 공통 어휘 자료(기록×단어, 집단×단어, 집단별 사용 비율)를 만들고, 집단별 특징어 선정(한 집단과 나머지 네 집단 비교)과 전체 어휘의 대응분석(5개 집단×1,450개 단어, 집단 간 차이를 네 축으로 요약)을 같은 단어로 연결해 단어별 해석(의심 여부에 따른 차이, 의심 유형 간 차이)과 목록별 비교(각 차이를 반영하는 특징어의 비중)로 잇습니다. 아래 줄은 검증과 공개(특징어 목록 평가, 검증 기록 360건, 공개 기준 적용)입니다."
highlight: false
facts:
  # 3.1절: 학습용 기록 수(요약과 같다)
  records: { ko: "2,876", en: "2,876" }
---
