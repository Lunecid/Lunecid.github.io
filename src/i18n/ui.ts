// src/i18n/ui.ts — 사이트 공통 UI 문구(한국어 기본, 영어 /en/).
// 규칙
// - ko와 en은 같은 키를 가진다(tests/unit/i18n.test.ts 에서 검사).
// - notice.* 는 권리자가 정한 고지문 원문이라 두 언어 모두 영어 원문을 쓴다. 고치지 않는다.
// - {n}, {date}, {name} 같은 자리표시자는 렌더링할 때 바꾼다.

export const languages = {
  ko: '한국어',
  en: 'English',
} as const;

export const defaultLang = 'ko';

export type Lang = keyof typeof languages;

export const ui = {
  ko: {
    // 사이트
    'site.skipToContent': '본문으로 건너뛰기',

    // 내비게이션
    'nav.label': '주 메뉴',
    'nav.research': '연구',
    'nav.projects': '프로젝트',
    'nav.records': '기록',
    'nav.playerLog': '플레이 로그',
    'nav.cvResume': '이력서 (PDF)',
    'nav.cvAcademic': 'Academic CV (PDF)',
    'nav.menu': '메뉴',
    // P2-3 (controller ruling 2): the open-state button text itself, not just an aria-label — "닫기 ×" verbatim.
    'nav.closeMenu': '닫기 ×',
    'nav.privacy': '개인정보 처리방침',
    'nav.credits': '출처·고지',
    'nav.stats': '방문 통계',
    'nav.brandSr': '백성은 홈',
    'nav.chooser': '선택 화면으로',
    'variant.switchToData': '일반 버전으로 보기',
    'variant.switchToGame': '게임 버전으로 보기',
    'variant.switchToData.short': '일반 버전',
    'variant.switchToGame.short': '게임 버전',

    // 버튼·조작
    'action.viewCertificate': '상장 보기',
    'action.close': '닫기',
    // Fix round 2 item 1 (WCAG 2.5.3): this is the button's own visible text, and it never changes with state —
    // aria-pressed plus an aria-hidden ON/OFF chip carry the state instead (see SiteFooter.astro).
    'action.reduceMotion': '모션 줄이기',
    // P2-7 (controller ruling 4): a note shown outside the button, via aria-describedby, only when the OS
    // "동작 줄이기" setting already forces it — the site toggle can add nothing to that.
    // Fix round 3 minor (item 1): reworded so it never reads as contradicting the "ON" chip next to it — this
    // describes *why* motion is reduced (the OS setting), not that the control itself is "off".
    'action.motionOsOff': '기기 설정에서 모션을 줄였습니다',
    'action.copy': '복사',
    'action.copied': '복사했습니다',
    'action.copyFailed': '복사 실패',
    'action.backToTop': '맨 위로',
    'action.viewProject': '프로젝트 보기',
    'action.email': '이메일',
    'action.github': 'GitHub',
    'action.fullSize': '크게 보기',
    'action.viewAsTable': '표로 보기',
    'action.paperPage': '논문 페이지',
    'action.caseStudy': '분석 케이스 보기',

    // 섹션 제목
    'section.github.title': 'GitHub 활동',
    'section.siteAchievements.title': '사이트 업적',
    'section.favoriteGames.title': '좋아하는 게임',
    'section.membershipCard.title': '회원 카드',

    // 프로필
    'card.photoAlt': '백성은 증명사진',

    // 연구
    'research.title': '연구',
    'research.interests': '연구 관심사',
    'research.publications': '논문',
    'research.inProgress': '진행 중인 연구',
    'research.abstract': '초록',
    'research.bibtex': 'BibTeX',
    'research.pdf': 'PDF',
    'research.pdfWhat': '(논문 저자 최종본)', // owner 2026-11-28: the paper's [PDF] button names its file (F-058: /records/ has a "PDF" jump)
    'research.doi': 'DOI',
    'research.code': 'Code',
    'research.aucSource': '논문에 보고된 값',
    'research.aucTable': '모델별 AUC',
    'research.gloss': '국문 제목',
    // owner 2026-12-20: 한국어로 쓴 논문(데이타베이스연구 논문, 석사 학위논문)은 국문 제목을 앞세우고 영문 제목을 보조로 단다
    'research.glossEn': '영문 제목',
    'research.inKorean': '한국어',

    // 논문 페이지(D-15). 'Abstract'·'Index Terms'는 영어 원문의 조판 요소라 컴포넌트에 둔다.
    'paper.authors': '저자',
    'paper.titleKo': '국문 제목',
    'paper.titleEn': '영문 제목',
    'paper.abstractKo': '국문 초록',
    'paper.abstractEn': '영문 초록',
    'paper.translation': '국문 번역',
    'paper.sheetNext': '다음 장',
    'paper.sheetBack': '앞 장',
    'paper.bibtexCopied': 'BibTeX를 클립보드에 복사했습니다.',
    'paper.bibtexCopyFailed': '복사하지 못했습니다. BibTeX를 선택해 두었으니 Ctrl+C(⌘C)로 복사해 주세요.',

    // 프로젝트
    'projects.title': '프로젝트',
    'projects.filterAll': '전체',
    'projects.filterLabel': '태그로 거르기',
    'projects.listLabel': '프로젝트 목록',
    'projects.count': '{n}개',
    'projects.countOne': '{n}개', // Korean has no singular/plural distinction
    'project.period': '기간',
    'project.org': '소속',
    'project.role': '내 역할',
    'project.teamTools': '팀이 쓴 도구',
    'project.result': '결과',
    'project.forGameTeams': '게임 팀에게',
    'project.researchContribution': '연구 기여',
    'project.repo': 'GitHub 저장소',
    'project.privateRepo': '저장소 비공개',
    'project.figure': '그림 {n}',
    'figure.play': '애니메이션 재생', // a figure with an animation (FigureVideo): the button over the still
    'figure.video': '그림 {n} 애니메이션',
    'project.figures': '그림',
    'project.report': '보고서 PDF',
    'project.slides': '발표자료 PDF',

    // 최근 소식(PATCH NOTES) 종류
    'news.kind.research': '연구',
    'news.kind.award': '수상',
    'news.kind.education': '학업',
    'news.kind.site': '사이트',

    // 기록·이력서
    'records.title': '기록·이력서',
    'records.education': '학력',
    'records.publications': '논문·발표',
    'records.awards': '수상',
    'records.activities': '대외활동',
    'records.certifications': '자격',
    'records.languages': '어학',
    'records.training': '교육',
    'records.inventory': '대외활동·자격·어학·교육',
    'records.skills': '기술',
    'records.skillsPrimary': '주력',
    'records.skillsFamiliar': '사용해 본 기술',
    'records.evidence': '근거',
    'records.daconRecord': 'DACON 기록',
    'records.paperCode': '{venue} 논문 코드',
    'records.resumes': '이력서 PDF',
    'records.gpa': '학점',
    'records.present': '현재',
    'records.expected': '졸업 예정',
    'records.hours': '{n}시간',
    'records.validUntil': '{date}까지 유효',
    'records.expired': '만료',
    'records.redaction': '개인정보 가림',
    'records.profile': '프로필',
    'records.lab': '연구실',
    'records.thesis': '학위논문',
    'records.projects': '프로젝트',
    'records.jump': '기록 바로 가기',
    // 이력서 PDF의 기준일 줄(owner 2026-11-28: 지원 요건 대응표가 빠지면서 jobfit.asOf에서 옮김)
    'records.asOf': '기준일',

    // 플레이 로그
    'playerLog.title': '플레이 로그',
    'playerLog.intro': '회원 카드와 좋아하는 게임·캐릭터, 이 사이트에서 모을 수 있는 업적을 모았습니다.',
    'playerLog.gameAchievements': '내 게임 업적',
    // 게임 기록(game-records.yaml) 카드의 문구. 자리표시 문구는 PLAYER_LOG_COPY_STATUS가 추적한다.
    'gameRecords.tier': '{tier} 달성',
    'gameRecords.rank': '{queue} {tier} · 최고 {rank}위',
    'gameRecords.main': '본계정',
    'gameRecords.alt': '부계정',
    'gameRecords.dateCapture': '스크린샷 날짜',
    'gameRecords.dateSaved': '스크린샷 저장일',
    'gameRecords.evidence': '증빙 보기',
    'gameRecords.viewerLabel': '기록 증빙',
    'favorites.characterCredit': '캐릭터 이미지 © COGNOSPHERE · 팬 콘텐츠, 공식 제휴 아님',
    'favorites.tablist': '좋아하는 게임 목록',
    'favorites.tiles': '최애 캐릭터',

    // 사이트 업적·토스트
    'achievement.unlocked': '업적 달성',
    'achievement.hiddenTitle': '???',
    'achievement.hiddenTitleSr': '숨은 업적, 달성하면 제목이 공개됩니다',
    'achievement.progress': '{n} / {total} 달성',
    'achievement.storageNote': '달성 기록은 이 브라우저에만 저장됩니다.',
    'achievement.storageBlocked': '이 브라우저가 저장을 막아 업적이 이 페이지에서만 유지됩니다.',
    'achievement.noJs': 'JavaScript를 켜면 업적이 기록됩니다.',
    'achievement.dismiss': '알림 닫기',
    'achievement.locked': '잠김',
    'achievement.region': '업적 알림',

    // 이미지 뷰어 (그림 · 상장)
    'modal.certificate': '상장',
    'modal.viewer': '이미지 보기',
    'viewer.previous': '이전 이미지',
    'viewer.next': '다음 이미지',
    'viewer.counter': '{current} / {total}',

    // 방문 통계
    'stats.title': '방문 통계',
    'stats.visits': '방문 수',
    'stats.topPages': '인기 페이지',
    'stats.referrers': '유입 경로',
    'stats.unavailable': '통계를 불러오지 못했습니다.',
    'stats.starting': '방문 집계를 시작하는 중입니다.',
    'stats.notCollecting': '아직 방문 통계를 모으지 않습니다.',
    'stats.offline': '방문 통계는 GoatCounter를 연결한 뒤 이 페이지에 공개합니다.',
    'stats.privacyLink': '통계를 켜면 모을 항목 보기 (개인정보 처리방침)',
    'stats.dashboard': 'GoatCounter 전체 대시보드 보기',
    'stats.liveTotal': '지금까지 누적 방문 수',
    'stats.range': '최근 {n}일',
    'stats.fetchedAt': '기준 시각',
    'stats.daily': '일별 방문',
    'stats.direct': '직접 방문',

    // GitHub
    'github.repos': '공개 저장소',
    'github.contributions': '기여 그래프',
    'github.fetchedAt': '기준 시각',
    'github.stars': '별 {n}',
    'github.contributionsTotal': '지난 1년 기여 {n}회',
    'github.profile': 'GitHub 프로필',

    // 404
    '404.title': '페이지를 찾을 수 없습니다.',
    '404.message': '보려는 포트폴리오 버전의 홈으로 이동할 수 있습니다.',
    '404.gameHome': '게임 버전 홈',
    '404.dataHome': '일반 버전 홈',

    // 푸터
    'footer.lastUpdated': '마지막 업데이트',
    'footer.copyright': '© {year} 백성은',
    'footer.fanContent': '게임 캐릭터 이미지는 팬 콘텐츠이며 공식 제휴가 아닙니다.',
    // AL-9 (DV-7): the localised half of the Valve notice; notice.valve holds the English trademark line.
    'footer.valveDisclaimer': 'Steam 데이터는 Steam Web API로 받아 있는 그대로 보여 드립니다. 이 사이트는 Valve와 제휴하거나 보증받지 않았습니다.',
    'footer.siteInfo': '사이트 정보',

    // 연동 계정(LINKED ACCOUNTS, account-link AL-9). 숫자는 쓰지 않고 {…}로 끼운다(spec §9.5).
    'accounts.caption': '연동 계정',
    'accounts.game.genshin': '원신',
    'accounts.game.zzz': '젠레스 존 제로',
    'accounts.game.lol': '리그 오브 레전드',
    'accounts.game.tft': '전략적 팀 전투',
    'accounts.game.steam': 'Steam',
    'accounts.close': '닫기',
    'accounts.prev': '이전 계정: {game}',
    'accounts.next': '다음 계정: {game}',
    'accounts.position': '{n} / {total}',
    'accounts.fetchedAt': '기준 시각',
    'accounts.data': '데이터: {source}',
    'accounts.stat.ar': '모험 등급',
    'accounts.stat.achievements': '업적',
    'accounts.stat.abyss': '나선 비경',
    'accounts.stat.theater': '환상극',
    'accounts.stat.worldLevel': '세계 레벨',
    'accounts.stat.ikLevel': '인터노트 레벨',
    'accounts.stat.medal.1': '시유 방어전',
    'accounts.stat.medal.2': '모의 전투 타워',
    'accounts.stat.medal.3': '위험 강습',
    'accounts.stat.medal.4': '최후의 결전',
    'accounts.stat.steamLevel': 'Steam 레벨',
    'accounts.stat.ownedGames': '보유 게임',
    'accounts.stat.playtimeTotal': '총 플레이',
    'accounts.stat.playtime2w': '최근 {n}주',
    'accounts.value.abyss': '{floor}층 {chamber}방',
    'accounts.value.theater': '{act}막',
    'accounts.value.hours': '{n}시간',
    'accounts.teaser.genshin': 'AR {n}',
    'accounts.teaser.zzz': 'LV {n}',
    'accounts.teaser.steam': '{n} H',
    'accounts.teaser.steamLevel': 'LV {n}',
    'accounts.teaser.lol': 'op.gg',
    'accounts.teaser.tft': 'lolchess.gg',
    'accounts.teaserSr.genshin': '모험 등급 {n}',
    'accounts.teaserSr.zzz': '인터노트 레벨 {n}',
    'accounts.teaserSr.steam': '총 플레이 {n}시간',
    'accounts.teaserSr.steamLevel': 'Steam 레벨 {n}',
    'accounts.teaserSr.lol': 'op.gg 전적 링크',
    'accounts.teaserSr.tft': 'lolchess.gg 전적 링크',
    'accounts.riot.lol': 'LoL 전적 보기 (op.gg)',
    'accounts.riot.tft': 'TFT 전적 보기 (lolchess.gg)',
    'accounts.riot.external': '외부 전적 사이트로 이동합니다. 이 사이트와 관계가 없는 사이트이며 새 탭에서 열립니다.',
    'accounts.newTab': '새 탭에서 열림',
    'accounts.state.unlinked': '미연동',
    'accounts.state.error': '오류',
    'accounts.state.stale': '오래됨',
    'accounts.manage': '연동 관리',
    'accounts.unsaved': '저장하지 않은 변경이 있습니다.',
    'accounts.discard': '버리고 닫기',
    'accounts.keepEditing': '계속 편집',
    'accounts.avatarAlt': '{title} 프로필 이미지',
    'accounts.framed': '이 화면은 다른 페이지 안에서 열 수 없습니다.',

    // 권리자 고지문(원문 고정)
    'notice.cognosphere': '© All rights reserved by COGNOSPHERE. Other properties belong to their respective owners.',
    'notice.zzzCopyright': '© All rights reserved by miHoYo',
    'notice.zzzLegalStatement':
      'Other properties and any right, title, and interest thereof and therein (intellectual property rights included) not derived from Zenless Zone Zero belong to their respective owners.',
    'notice.riot':
      "Seongeun Baek's portfolio isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.",
    'notice.valve': '© Valve Corporation. Steam and the Steam logo are trademarks and/or registered trademarks of Valve Corporation in the U.S. and/or other countries.',
    'notice.riotAssets':
      'Seongeun Baek\'s portfolio was created under Riot Games\' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.',
    'notice.blizzard':
      '©2014 Blizzard Entertainment, Inc. All rights reserved. Heroes of Warcraft is a trademark, and Hearthstone is a registered trademark of Blizzard Entertainment, Inc. in the U.S. and/or other countries.',
  },
  en: {
    // Site
    'site.skipToContent': 'Skip to content',

    // Navigation
    'nav.label': 'Main navigation',
    'nav.research': 'Research',
    'nav.projects': 'Projects',
    'nav.records': 'Records',
    'nav.playerLog': 'Player Log',
    'nav.cvResume': 'Résumé (PDF)',
    'nav.cvAcademic': 'Academic CV (PDF)',
    'nav.menu': 'Menu',
    'nav.closeMenu': 'Close ×',
    'nav.privacy': 'Privacy',
    'nav.credits': 'Credits',
    'nav.stats': 'Visitor stats',
    'nav.brandSr': 'Seongeun Baek home',
    'nav.chooser': 'Choose a portfolio',
    'variant.switchToData': 'View general version',
    'variant.switchToGame': 'View game version',
    'variant.switchToData.short': 'General version',
    'variant.switchToGame.short': 'Game version',

    // Buttons and controls
    'action.viewCertificate': 'View certificate',
    'action.close': 'Close',
    'action.reduceMotion': 'Reduce motion',
    'action.motionOsOff': 'Motion reduced by your device setting',
    'action.copy': 'Copy',
    'action.copied': 'Copied',
    'action.copyFailed': 'Copy failed',
    'action.backToTop': 'Back to top',
    'action.viewProject': 'View project',
    'action.email': 'Email',
    'action.github': 'GitHub',
    'action.fullSize': 'View full size',
    'action.viewAsTable': 'View as table',
    'action.paperPage': 'Paper page',
    'action.caseStudy': 'Open the case study',

    // Section titles
    'section.github.title': 'GitHub activity',
    'section.siteAchievements.title': 'Site achievements',
    'section.favoriteGames.title': 'Games I play',
    'section.membershipCard.title': 'Membership card',

    // Profile
    'card.photoAlt': 'ID photo of Seongeun Baek',

    // Research
    'research.title': 'Research',
    'research.interests': 'Research interests',
    'research.publications': 'Publications',
    'research.inProgress': 'Work in progress',
    'research.abstract': 'Abstract',
    'research.bibtex': 'BibTeX',
    'research.pdf': 'PDF',
    'research.pdfWhat': '(paper, accepted manuscript)',
    'research.doi': 'DOI',
    'research.code': 'Code',
    'research.aucSource': 'Values as reported in the paper',
    'research.aucTable': 'AUC by model',
    'research.gloss': 'Korean title',
    // owner 2026-12-20: a paper written in Korean is marked so after its English title on English pages
    'research.glossEn': 'English title',
    'research.inKorean': 'in Korean',

    // Paper page (D-15). 'Abstract' and 'Index Terms' belong to the English original, so they live in the component.
    'paper.authors': 'Authors',
    'paper.titleKo': 'Korean title',
    'paper.titleEn': 'English title',
    'paper.abstractKo': 'Korean abstract',
    'paper.abstractEn': 'English abstract',
    'paper.translation': 'Korean translation',
    'paper.sheetNext': 'Next page',
    'paper.sheetBack': 'Previous page',
    'paper.bibtexCopied': 'BibTeX copied to the clipboard.',
    'paper.bibtexCopyFailed': 'Could not copy. The BibTeX is selected; press Ctrl+C (⌘C) to copy it.',

    // Projects
    'projects.title': 'Projects',
    'projects.filterAll': 'All',
    'projects.filterLabel': 'Filter by tag',
    'projects.listLabel': 'Project list',
    'projects.count': '{n} works', // the game library counts papers too
    'projects.countOne': '{n} work', // P2-8: proper singular ("1 work", not "1 works")
    'project.period': 'Period',
    'project.org': 'Affiliation',
    'project.role': 'My role',
    'project.teamTools': 'Team tools',
    'project.result': 'Results',
    'project.forGameTeams': 'For game teams',
    'project.researchContribution': 'Research contribution',
    'project.repo': 'GitHub repository',
    'project.privateRepo': 'Private repository',
    'project.figure': 'Figure {n}',
    'figure.play': 'Play animation',
    'figure.video': 'Figure {n} animation',
    'project.figures': 'Figures',
    'project.report': 'Report (PDF)',
    'project.slides': 'Slides (PDF)',

    // News (PATCH NOTES) kinds
    'news.kind.research': 'Research',
    'news.kind.award': 'Award',
    'news.kind.education': 'Education',
    'news.kind.site': 'Site',

    // Records and résumé
    'records.title': 'Records & CV',
    'records.education': 'Education',
    'records.publications': 'Publications and talks',
    'records.awards': 'Awards',
    'records.activities': 'Activities',
    'records.certifications': 'Certifications',
    'records.languages': 'Languages',
    'records.training': 'Training',
    'records.inventory': 'Activities, certificates, languages and training',
    'records.skills': 'Skills',
    'records.skillsPrimary': 'Primary',
    'records.skillsFamiliar': 'Also used',
    'records.evidence': 'Evidence',
    'records.daconRecord': 'DACON record',
    'records.paperCode': '{venue} paper code',
    'records.resumes': 'Résumé PDFs',
    'records.gpa': 'GPA',
    'records.present': 'Present',
    'records.expected': 'Expected',
    'records.hours': '{n} hours',
    'records.validUntil': 'Valid until {date}',
    'records.expired': 'Expired',
    'records.redaction': 'Personal details hidden',
    'records.profile': 'Profile',
    'records.lab': 'Lab',
    'records.thesis': 'Thesis',
    'records.projects': 'Projects',
    'records.jump': 'Jump to a section',
    // the résumé PDFs' as-of line (owner 2026-11-28: moved from jobfit.asOf when the job-fit table left)
    'records.asOf': 'As of',

    // Player Log
    'playerLog.title': 'Player Log',
    'playerLog.intro': 'A membership card, the games and characters I like, and the achievements you can collect on this site.',
    'playerLog.gameAchievements': 'My game achievements',
    'gameRecords.tier': 'Reached {tier}',
    'gameRecords.rank': '{queue} {tier} · best rank {rank}',
    'gameRecords.main': 'main account',
    'gameRecords.alt': 'alt account',
    'gameRecords.dateCapture': 'Screenshot date',
    'gameRecords.dateSaved': 'Screenshot saved',
    'gameRecords.evidence': 'View screenshot',
    'gameRecords.viewerLabel': 'Record evidence',
    'favorites.characterCredit': 'Character art © COGNOSPHERE · Fan content, not officially affiliated',
    'favorites.tablist': 'Favorite games',
    'favorites.tiles': 'Favorite characters',

    // Site achievements and toasts
    'achievement.unlocked': 'Achievement unlocked',
    'achievement.hiddenTitle': '???',
    'achievement.hiddenTitleSr': 'Hidden achievement, title revealed on unlock',
    'achievement.progress': '{n} / {total} unlocked',
    'achievement.storageNote': 'Progress is saved only in this browser.',
    'achievement.storageBlocked': 'This browser blocks storage, so achievements last only on this page.',
    'achievement.noJs': 'Turn on JavaScript to record achievements.',
    'achievement.dismiss': 'Dismiss',
    'achievement.locked': 'Locked',
    'achievement.region': 'Achievement notifications',

    // Image viewer (figures · certificates)
    'modal.certificate': 'Certificate',
    'modal.viewer': 'Image viewer',
    'viewer.previous': 'Previous image',
    'viewer.next': 'Next image',
    'viewer.counter': '{current} / {total}',

    // Visitor stats
    'stats.title': 'Visitor stats',
    'stats.visits': 'Visits',
    'stats.topPages': 'Top pages',
    'stats.referrers': 'Referrers',
    'stats.unavailable': 'Could not load the statistics.',
    'stats.starting': 'Visit counting is just getting started.',
    'stats.notCollecting': 'Visitor statistics are not being collected yet.',
    'stats.offline': 'Visitor statistics will be published on this page once GoatCounter is connected.',
    'stats.privacyLink': 'What would be collected (privacy policy)',
    'stats.dashboard': 'Open the full GoatCounter dashboard',
    'stats.liveTotal': 'Total visits so far',
    'stats.range': 'Last {n} days',
    'stats.fetchedAt': 'As of',
    'stats.daily': 'Daily visits',
    'stats.direct': 'Direct',

    // GitHub
    'github.repos': 'Public repositories',
    'github.contributions': 'Contributions',
    'github.fetchedAt': 'As of',
    'github.stars': '{n} stars',
    'github.contributionsTotal': '{n} contributions in the last year',
    'github.profile': 'GitHub profile',

    // 404
    '404.title': 'Page not found.',
    '404.message': 'You can go to the home page of either portfolio version.',
    '404.gameHome': 'Game version home',
    '404.dataHome': 'General version home',

    // Footer
    'footer.lastUpdated': 'Last updated',
    'footer.copyright': '© {year} Seongeun Baek',
    'footer.fanContent': 'Game character art is fan content and is not officially affiliated with the rights holders.',
    'footer.valveDisclaimer': 'Steam data comes from the Steam Web API and is shown as is. This site is not affiliated with or endorsed by Valve.',
    'footer.siteInfo': 'Site information',

    // Linked accounts (account-link AL-9). No digit literals; numbers come in through {…} (spec §9.5).
    // Game-content names (stat labels) are unconfirmed and marked for the owner (OQ-4).
    'accounts.caption': 'Linked accounts',
    'accounts.game.genshin': 'Genshin Impact',
    'accounts.game.zzz': 'Zenless Zone Zero',
    'accounts.game.lol': 'League of Legends',
    'accounts.game.tft': 'Teamfight Tactics',
    'accounts.game.steam': 'Steam',
    'accounts.close': 'Close',
    'accounts.prev': 'Previous account: {game}',
    'accounts.next': 'Next account: {game}',
    'accounts.position': '{n} / {total}',
    'accounts.fetchedAt': 'As of',
    'accounts.data': 'Data: {source}',
    'accounts.stat.ar': 'Adventure Rank',
    'accounts.stat.achievements': 'Achievements',
    'accounts.stat.abyss': 'Spiral Abyss',
    'accounts.stat.theater': 'Imaginarium Theater',
    'accounts.stat.worldLevel': 'World Level',
    'accounts.stat.ikLevel': 'Inter-Knot Level',
    'accounts.stat.medal.1': 'Shiyu Defense',
    'accounts.stat.medal.2': 'Simulated Battle Tower',
    'accounts.stat.medal.3': 'Deadly Assault',
    'accounts.stat.medal.4': 'Final Showdown',
    'accounts.stat.steamLevel': 'Steam Level',
    'accounts.stat.ownedGames': 'Games owned',
    'accounts.stat.playtimeTotal': 'Total playtime',
    'accounts.stat.playtime2w': 'Last {n} weeks',
    'accounts.value.abyss': 'Floor {floor} · Chamber {chamber}',
    'accounts.value.theater': 'Act {act}',
    'accounts.value.hours': '{n} h',
    'accounts.teaser.genshin': 'AR {n}',
    'accounts.teaser.zzz': 'LV {n}',
    'accounts.teaser.steam': '{n} H',
    'accounts.teaser.steamLevel': 'LV {n}',
    'accounts.teaser.lol': 'op.gg',
    'accounts.teaser.tft': 'lolchess.gg',
    'accounts.teaserSr.genshin': 'Adventure Rank {n}',
    'accounts.teaserSr.zzz': 'Inter-Knot Level {n}',
    'accounts.teaserSr.steam': 'Total playtime {n} hours',
    'accounts.teaserSr.steamLevel': 'Steam Level {n}',
    'accounts.teaserSr.lol': 'op.gg match history link',
    'accounts.teaserSr.tft': 'lolchess.gg match history link',
    'accounts.riot.lol': 'LoL match history (op.gg)',
    'accounts.riot.tft': 'TFT match history (lolchess.gg)',
    'accounts.riot.external': 'This goes to an external match history site. It is not affiliated with this site and opens in a new tab.',
    'accounts.newTab': 'opens in a new tab',
    'accounts.state.unlinked': 'Not linked',
    'accounts.state.error': 'Error',
    'accounts.state.stale': 'Out of date',
    'accounts.manage': 'Manage links',
    'accounts.unsaved': 'You have unsaved changes.',
    'accounts.discard': 'Discard and close',
    'accounts.keepEditing': 'Keep editing',
    'accounts.avatarAlt': '{title} profile picture',
    'accounts.framed': 'This page cannot be opened inside another page.',

    // Rights holders' notices (verbatim, do not edit)
    'notice.cognosphere': '© All rights reserved by COGNOSPHERE. Other properties belong to their respective owners.',
    'notice.zzzCopyright': '© All rights reserved by miHoYo',
    'notice.zzzLegalStatement':
      'Other properties and any right, title, and interest thereof and therein (intellectual property rights included) not derived from Zenless Zone Zero belong to their respective owners.',
    'notice.riot':
      "Seongeun Baek's portfolio isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.",
    'notice.valve': '© Valve Corporation. Steam and the Steam logo are trademarks and/or registered trademarks of Valve Corporation in the U.S. and/or other countries.',
    'notice.riotAssets':
      'Seongeun Baek\'s portfolio was created under Riot Games\' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.',
    'notice.blizzard':
      '©2014 Blizzard Entertainment, Inc. All rights reserved. Heroes of Warcraft is a trademark, and Hearthstone is a registered trademark of Blizzard Entertainment, Inc. in the U.S. and/or other countries.',
  },
} as const;

export type UiKey = keyof (typeof ui)[typeof defaultLang];
