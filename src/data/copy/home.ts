// src/data/copy/home.ts — the game version's home: the title screen, the achievements, the favourite games, the news
// and the status window. Facts are tokens (resolveDeep in the view); %n is a number and %q a name the view fills in from
// the data; hrefs are base form (pageHref).
import { t, type Localized } from '../../i18n/utils';
import type { IconName } from '../../components/game/Icon.astro';

export interface GameHomeCopy {
  /** Over the name. */
  role: string;
  /** The street picture: what is on the billboard, and the button that holds its signs still. */
  street: string;
  signs: { stop: string; go: string };
  menu: { label: string; items: { num: string; href: string; title: string; caption: string }[] };
  feats: {
    title: string;
    /** The two ranks reached in games, hung as neon signs: the picture's alt, and the note with the best place. */
    alt: string;
    best: string;
    items: { icon: IconName; title: string; note: string }[];
  };
  favorites: { title: string; more: string };
  notes: string;
  status: { title: string; name: string; job: string; place: string; mail: string };
}

export const homeCopy: Localized<GameHomeCopy> = {
  ko: {
    role: '게이머 & 게임 데이터 분석가',
    street: '비 온 밤의 네온 거리. DATA 간판과 GAME 간판 사이 큰 전광판에 지금 하는 게임, 젠레스 존 제로의 레미엘이 나옵니다. 간판이 움직이는 동안에는 원신의 유라와 모나, 리그 오브 레전드의 이즈리얼도 차례로 나옵니다.',
    signs: { stop: '간판 움직임 멈추기', go: '간판 움직임 다시 시작' },
    menu: {
      label: '사이트 메뉴',
      items: [
        { num: '01', href: '/research/', title: t('ko', 'nav.research'), caption: 'LoL 교전 · PUBG 탈락 예측' },
        { num: '02', href: '/projects/', title: t('ko', 'nav.projects'), caption: '{awards.name:top} {awards.count:top}회' },
        { num: '03', href: '/records/', title: t('ko', 'nav.records'), caption: '학력 · 수상 · 이력서' },
        { num: '04', href: '/player-log/', title: t('ko', 'nav.playerLog'), caption: '좋아하는 게임 %n개' },
      ],
    },
    feats: {
      title: '업적',
      alt: '네온으로 만든 왕관과, 숫자 293을 두른 월계관',
      best: '%q 최고 %n위',
      items: [
        { icon: 'mic', title: '{pub.cog-2026-engagement.venueShort}', note: '{pub.cog-2026-engagement.format} · 스페인 마드리드' },
        { icon: 'book', title: '{pub.sac-2027-evaluation-units.venueShort}', note: '정규 논문 채택 · {pub.sac-2027-evaluation-units.format} 예정' },
        { icon: 'cup', title: '{award.busan-mayor-award.name}', note: '{project.school-zone-blindspots.title} · {award.busan-mayor-award.year}' },
        { icon: 'cup', title: '{award.multicampus-grand-award.name}', note: '{project.kickick-park.title} · 멀티캠퍼스 {award.multicampus-grand-award.year}' },
        { icon: 'medal', title: '{award.cds-encouragement-award.name}', note: '{award.cds-encouragement-award.contest} · {award.cds-encouragement-award.year}' },
        { icon: 'card', title: '{cert.adsp.short} · {cert.cds-bigdata-2.short}', note: '%n년 취득' },
      ],
    },
    favorites: { title: '좋아하는 게임', more: '플레이 로그에서 보기' },
    notes: '패치 노트',
    status: { title: 'Status', name: '이름', job: '직업', place: '위치', mail: '이메일' },
  },
  en: {
    role: 'Gamer & Game Data Analyst',
    street: 'A neon street on a rainy night. Between a DATA sign and a GAME sign, the big billboard shows a game I play now: Remielle of Zenless Zone Zero. While the signs move, Eula and Mona of Genshin Impact and Ezreal of League of Legends come up there too.',
    signs: { stop: 'Pause the moving signs', go: 'Resume the moving signs' },
    menu: {
      label: 'Site menu',
      items: [
        { num: '01', href: '/research/', title: t('en', 'nav.research'), caption: 'LoL fights · PUBG eliminations' },
        { num: '02', href: '/projects/', title: t('en', 'nav.projects'), caption: '{awards.name:top} ×{awards.count:top}' },
        { num: '03', href: '/records/', title: t('en', 'nav.records'), caption: 'Education · awards · CV' },
        { num: '04', href: '/player-log/', title: t('en', 'nav.playerLog'), caption: '%n favorite games' },
      ],
    },
    feats: {
      title: 'Achievements',
      alt: 'A crown, and a laurel wreath around the number 293, in neon tubes',
      best: '%q, best rank %n',
      items: [
        { icon: 'mic', title: '{pub.cog-2026-engagement.venueShort}', note: '{pub.cog-2026-engagement.format} · Madrid, Spain' },
        { icon: 'book', title: '{pub.sac-2027-evaluation-units.venueShort}', note: 'Regular paper accepted · oral presentation upcoming' },
        { icon: 'cup', title: '{award.busan-mayor-award.name}', note: '{project.school-zone-blindspots.title} · {award.busan-mayor-award.year}' },
        { icon: 'cup', title: '{award.multicampus-grand-award.name}', note: '{project.kickick-park.title} · Multicampus {award.multicampus-grand-award.year}' },
        { icon: 'medal', title: '{award.cds-encouragement-award.name}', note: '{award.cds-encouragement-award.contest} · {award.cds-encouragement-award.year}' },
        { icon: 'card', title: '{cert.adsp.short} · {cert.cds-bigdata-2.short}', note: 'Certified in %n' },
      ],
    },
    favorites: { title: 'Favorite games', more: 'See them in the player log' },
    notes: 'Patch notes',
    status: { title: 'Status', name: 'Name', job: 'Class', place: 'Location', mail: 'Email' },
  },
};
