// Оккультное: Искусства, Навыки (occult.json), книги (books.json), языки (languages.json), масштабы ступеней.
import type { ArtId, ArtRef, BookRef, CatalogFile, LanguageRef, OccultRef, Tier } from './types';
import occultFile from './catalog/occult.json';
import booksFile from './catalog/books.json';
import languagesFile from './catalog/languages.json';
import artsFile from './catalog/arts.json';

export const OCCULT = (occultFile as CatalogFile<OccultRef>).entries;
export const BOOKS = (booksFile as CatalogFile<BookRef>).entries;
export const LANGUAGES = (languagesFile as CatalogFile<LanguageRef>).entries;
export const ARTS = (artsFile as CatalogFile<ArtRef>).entries;
const byId = <T extends { id: string }>(list: T[]) => Object.fromEntries(list.map(e => [e.id, e])) as Record<string, T>;
export const OCCULT_BY_ID = byId(OCCULT);
export const BOOK_BY_ID = byId(BOOKS);
export const LANG_BY_ID = byId(LANGUAGES);
export const ART_REF = Object.fromEntries(ARTS.map(a => [a.artId, a])) as Record<ArtId, ArtRef>;

export const ART_NAME: Record<ArtId, string> = {
  horomachistry: 'Горомахия', hushery: 'Исихастика', ithastry: 'Итастрия', nyctodromy: 'Никтодромия', illumination: 'Просветление',
  birdsong: 'Птичья песнь', bosk: 'Пуща', skolekosophy: 'Сколекософия', preservation: 'Сохранение',
};
export const artName = (id: string) => ART_NAME[id as ArtId] ?? id;

/** Вид языка в строке: явный, древний, Незримый. */
export const LANG_KIND: Record<LanguageRef['kind'], string> = { open: 'явный', ancient: 'древний', unseen: 'незримый' };

export const TIER_ROMAN = ['I', 'II', 'III', 'IV'] as const;
export const TIERS: Tier[] = [1, 2, 3, 4];

/** Масштабы ступеней (Ядро правил → «Масштабы ступеней»). */
export const TIER_SCALE: Record<Tier, { name: string; time: string; targets: string; duration: string; power: string; damage: string; soul: string }> = {
  1: { name: 'Знак', time: 'действие (ход)', targets: 'сам, предмет в руках, один человек касанием', duration: 'сцена', power: 'бонус или штраф ±10; мелочь, которую можно списать на совпадение', damage: '1d6', soul: '—' },
  2: { name: 'Обряд', time: 'минуты', targets: 'несколько в комнате, в поле зрения', duration: 'до сна', power: '±20; явное, но тихое чудо', damage: '1d8', soul: '1 трещина; Аспект ±1' },
  3: { name: 'Таинство', time: 'час, ритуал', targets: 'здание, группа, улица', duration: 'вылазка', power: 'меняет обстоятельство целиком: открыть запертое, стереть память, призвать младшую сущность', damage: '2d6', soul: '2 трещины; Аспект ±2' },
  4: { name: 'Сокровенное', time: 'ночь, подготовленный ритуал', targets: 'квартал, История, место в Обители', duration: 'до снятия или навсегда', power: 'меняет мир: открыть Дверь Обители, воззвать к Имени', damage: '2d10', soul: 'часть Души; Аспект ±3' },
};
export const SCALE_ROWS = [['time', 'Время'], ['targets', 'Цели'], ['duration', 'Длительность'], ['power', 'Сила'], ['damage', 'Урон, лечение'], ['soul', 'Душа, Аспекты']] as const;
