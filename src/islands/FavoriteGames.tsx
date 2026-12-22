// The favourite games as a game library: the list, the picked game beside it, and in the light of the street its
// character or, for a game without one, its sign. Every game's words are in the server markup, one panel a game: with
// JavaScript they share one grid cell, so the longest text sets the height and nothing moves when another game is
// picked; without it the list stays out (base.css) and they follow each other. The characters' pictures come only once
// the island runs (client:visible), so they never join the page's first requests.
import { useEffect, useId, useRef, useState, type JSX, type KeyboardEvent } from 'react';
import { creditParts } from '../lib/credit';
import { preloadImage, type IslandImage } from '../lib/island-image';
import { playSfx } from '../lib/sound';
import type { CharacterId, GameId } from '../types';
import './FavoriteGames.css';

export interface FavoriteCharacter {
  id: CharacterId;
  name: string;
  art: IslandImage;
  /** One of the owner's favourites: has a place in the row of characters. */
  favorite: boolean;
}

export interface FavoriteGame {
  id: GameId;
  name: string;
  /** The English name and the studio. */
  from: string;
  why: string | null;
  facts: { label: string; value: string }[];
  icon: { src: string; srcSet?: string };
  /** The first one stands on the stage when the game is picked. */
  characters: FavoriteCharacter[];
  /** What hangs on the stage when the game has no character. */
  sign: string | null;
}

export interface FavoriteGamesProps {
  games: FavoriteGame[];
  labels: { list: string; characters: string };
  credit: string | null;
}

/** The art is painted this wide inside a character's small picture (FavoriteGames.css --zoom × its width). */
const FACE_SIZES = '30rem';

export default function FavoriteGames({ games, labels, credit }: FavoriteGamesProps): JSX.Element {
  const uid = useId();
  const [picked, setPicked] = useState<GameId>(games[0].id);
  const [focusId, setFocusId] = useState<GameId>(games[0].id);
  const first = games[0].characters[0]?.id ?? games[0].id;
  const [scene, setScene] = useState<CharacterId | GameId>(first);
  // Scenes that have been shown stay mounted, so a second look needs no second decode. Empty on the server and in the
  // first client render: the list is a tab list, and the art is there, only once React runs.
  const [seen, setSeen] = useState<readonly string[]>([]);
  const live = seen.length > 0;
  // a tile of the home names its game by the place in the list (?game=3): an address carries no game's trademark
  useEffect(() => {
    const game = games[Number(new URLSearchParams(window.location.search).get('game')) - 1] ?? games[0];
    const shown = game.characters[0]?.id ?? game.id;
    setPicked(game.id);
    setFocusId(game.id);
    setScene(shown);
    setSeen([shown]);
  }, []);

  const list = useRef<HTMLDivElement>(null);
  const tabs = useRef(new Map<GameId, HTMLButtonElement>());
  // on a phone the list is a strip: the picked game moves to its middle, and only the strip scrolls
  useEffect(() => {
    const strip = list.current;
    const tab = tabs.current.get(picked);
    if (strip && tab) strip.scrollLeft = tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2;
  }, [picked]);

  const pick = (game: FavoriteGame, character: FavoriteCharacter | undefined) => {
    const next = character?.id ?? game.id;
    if (next === scene) return;
    setPicked(game.id);
    setFocusId(game.id);
    setScene(next);
    setSeen((ids) => (ids.includes(next) ? ids : [...ids, next]));
    void playSfx('select');
  };

  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = games.findIndex((game) => game.id === focusId);
    const to: Record<string, number> = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: games.length - 1 };
    if (!(event.key in to)) return;
    event.preventDefault();
    tabs.current.get(games[(to[event.key] + games.length) % games.length].id)?.focus();
  };

  const favorites = games.flatMap((game) => game.characters.filter((character) => character.favorite).map((character) => ({ game, character })));

  return (
    <div className="fg">
      <div ref={list} className="fg__list" role="tablist" aria-label={labels.list} aria-orientation="vertical" onKeyDown={onTabKey}>
        {games.map((game, i) => (
          <button
            key={game.id}
            ref={(el) => {
              if (el) tabs.current.set(game.id, el);
              else tabs.current.delete(game.id);
            }}
            id={`${uid}-tab-${i}`}
            type="button"
            role="tab"
            className="fg__tab"
            aria-selected={game.id === picked}
            aria-controls={`${uid}-game-${i}`}
            tabIndex={game.id === focusId ? 0 : -1}
            onFocus={() => setFocusId(game.id)}
            onPointerEnter={() => {
              if (game.characters[0]) void preloadImage(game.characters[0].art);
            }}
            onClick={() => {
              if (game.id !== picked) pick(game, game.characters[0]);
            }}
          >
            <img className="fg__icon" src={game.icon.src} srcSet={game.icon.srcSet} width={64} height={64} alt="" loading="lazy" decoding="async" />
            <span className="fg__label" data-name={game.name}>{game.name}</span>
          </button>
        ))}
      </div>

      <div className="fg__games">
        {games.map((game, i) => (
          <div
            key={game.id}
            id={`${uid}-game-${i}`}
            className="fg__game"
            data-on={game.id === picked}
            role={live ? 'tabpanel' : undefined}
            aria-labelledby={live ? `${uid}-tab-${i}` : undefined}
            tabIndex={live && game.id === picked ? 0 : undefined}
          >
            <h3 className="fg__name">{game.name}</h3>
            <p className="fg__from" lang="en">
              {game.from}
            </p>
            {game.why !== null && <p className="fg__why">{game.why}</p>}
            <dl className="fg__facts">
              {game.facts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>

      <div className="fg__arts" aria-hidden="true">
        {games.flatMap((game) => [
          ...game.characters.filter((character) => seen.includes(character.id)).map((character) => (
            <Art key={character.id} id={character.id} on={scene === character.id} image={character.art} />
          )),
          game.sign !== null && seen.includes(game.id) && (
            <div key={game.id} className="fg__art fg__art--sign" data-on={scene === game.id}>
              <img src={game.sign} width={512} height={512} alt="" />
            </div>
          ),
        ])}
      </div>

      {favorites.length > 0 && (
        <div className="fg__cast" role="group" aria-labelledby={`${uid}-cast`}>
          <p id={`${uid}-cast`} className="fg__cast-t">
            {labels.characters}
          </p>
          {favorites.map(({ game, character }) => (
            <button
              key={character.id}
              type="button"
              className="fg__who"
              disabled={!live}
              aria-pressed={live ? scene === character.id : undefined}
              onPointerEnter={() => void preloadImage(character.art)}
              onClick={() => pick(game, character)}
            >
              <span className="fg__face" data-who={character.id}>
                {live ? <Img image={character.art} sizes={FACE_SIZES} /> : <noscript><Img image={character.art} sizes={FACE_SIZES} /></noscript>}
              </span>
              {character.name} <small className="fg__of">{game.name}</small>
            </button>
          ))}
        </div>
      )}

      {credit !== null && (
        <p className="fg__credit">
          {creditParts(credit).map((part, i) => (
            <span key={part}>
              {i > 0 && ' '}
              <span className="fg__credit-part">{part}</span>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/** One character on the stage: comes in once its picture is decoded, and leaves when another one is picked. */
function Art({ id, image, on }: { id: CharacterId; image: IslandImage; on: boolean }): JSX.Element {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void preloadImage(image).then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [image]);
  return (
    <div className="fg__art" data-who={id} data-on={on && ready}>
      <Img image={image} />
    </div>
  );
}

function Img({ image, sizes = image.sizes }: { image: IslandImage; sizes?: string }): JSX.Element {
  return (
    <picture>
      {image.avifSrcSet && <source type="image/avif" srcSet={image.avifSrcSet} sizes={sizes} />}
      <img src={image.src} srcSet={image.srcSet} sizes={sizes} width={image.width} height={image.height} alt="" loading="lazy" decoding="async" />
    </picture>
  );
}
