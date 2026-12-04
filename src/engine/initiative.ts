// Инициатива (26 «Бой», карты хода): колоду раздаёт приложение — одна карта на персонажа и одна на группу одинаковых противников.
// Ход идёт от старшей карты. При равном достоинстве старшинство мастей ♠ → ♣ → ♥ → ♦.
export type Suit = '♠' | '♣' | '♥' | '♦';
export const SUITS: Suit[] = ['♠', '♣', '♥', '♦'];
/** Достоинство: 2–10, В 11, Д 12, К 13, Т 14. */
export interface InitCard { rank: number; suit: Suit; who: string }

const RANK_NAME: Record<number, string> = { 11: 'В', 12: 'Д', 13: 'К', 14: 'Т' };
/** «К ♠», «10 ♣». */
export const cardText = (c: Pick<InitCard, 'rank' | 'suit'>) => `${RANK_NAME[c.rank] ?? c.rank} ${c.suit}`;

/** Порядок хода: старшая карта первой. */
export const initOrder = (cards: InitCard[]) =>
  [...cards].sort((a, b) => b.rank - a.rank || SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit));

/** Раздача из колоды 52 без повторов, в порядке хода. */
export function dealInitiative(who: string[], rnd: () => number = Math.random): InitCard[] {
  const deck = SUITS.flatMap(suit => Array.from({ length: 13 }, (_, i) => ({ rank: i + 2, suit })));
  const cards = who.slice(0, deck.length).map(w => {
    const [card] = deck.splice(Math.floor(rnd() * deck.length), 1);
    return { ...card, who: w };
  });
  return initOrder(cards);
}
