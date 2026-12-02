// Барабан: общий компонент цифры (анимации 1 декабря). Режимы: roll — бросок, step — Stepper, fast — число из расчёта приложения.
// Значение в данных меняется сразу, барабан только показывает смену. Первый показ — без анимации (кроме spin).
import { useState, type CSSProperties } from 'react';

export type DrumMode = 'roll' | 'step' | 'fast';

const DIGIT = /\d/;
const tokens = (s: string) => s.split(/(\d+)/);
const numbers = (s: string) => (s.match(/\d+/g) ?? []).map(Number);

/** Направление: первое изменившееся число выросло — вверх (1), уменьшилось — вниз (−1). */
export function drumDirection(from: string, to: string): 1 | -1 {
  const a = numbers(from), b = numbers(to);
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return b[i] > a[i] ? 1 : -1;
  return 1;
}

export interface Slot { to: string; from?: string; place: number }
/** Разряды: числа выравниваются вправо, разделители («/», «%», «+», пробелы) не крутятся.
 *  from — прежняя цифра разряда (только если барабан крутится). Разная разметка — без анимации. */
export function drumSlots(from: string | null, to: string, roll: boolean): Slot[] {
  const tt = tokens(to);
  const ft = from === null ? null : tokens(from);
  const same = ft !== null && ft.length === tt.length && ft.every((t, i) => i % 2 === 1 || t === tt[i]);
  const out: Slot[] = [];
  tt.forEach((t, i) => {
    if (i % 2 === 0) { for (const ch of t) out.push({ to: ch, place: -1 }); return; }
    const f = from === null ? '' : same ? ft![i] : null;
    t.split('').forEach((ch, j) => {
      const place = t.length - 1 - j;
      const old = f === null ? undefined : f.length - 1 - place >= 0 ? f[f.length - 1 - place] : '';
      const spin = roll ? true : old !== undefined && old !== ch;
      out.push({ to: ch, place, from: spin ? old ?? '' : undefined });
    });
  });
  return out;
}

const rnd = () => String(Math.floor(Math.random() * 10));
/** Время и задержка разряда, мс. roll: единицы ~500, десятки и старше ~800; step 120; fast 200. */
export const drumTiming = (mode: DrumMode, place: number) => (mode === 'roll' ? (place === 0 ? 500 : 800) : mode === 'step' ? 120 : 200);

export function Drum({ value, mode = 'fast', spin, from, delay = 0, className }: {
  value: string | number; mode?: DrumMode;
  /** from — прежнее значение при первом показе (Toast «5 → 4»). */
  from?: string | number;
  /** spin — крутить при первом показе (результат броска). */
  spin?: boolean; delay?: number; className?: string;
}) {
  const text = String(value);
  const [s, setS] = useState({ from: from !== undefined ? String(from) : spin ? null as string | null : text, to: text, n: spin || from !== undefined ? 1 : 0 });
  if (s.to !== text) setS({ from: s.to, to: text, n: s.n + 1 });
  const animate = s.n > 0;
  const dir = s.from === null ? 1 : drumDirection(s.from, s.to);
  const slots = animate ? drumSlots(s.from, s.to, mode === 'roll') : drumSlots(null, s.to, false).map(x => ({ ...x, from: undefined }));
  return (
    <span className={`drum${className ? ` ${className}` : ''}`}>
      <span className="drum-text">{text}</span>
      <span className="drum-face" aria-hidden="true">
        {slots.map((sl, i) => {
          if (!DIGIT.test(sl.to) || sl.from === undefined) return <span key={i} className="drum-cell">{sl.to}</span>;
          const mid = mode === 'roll' ? Array.from({ length: sl.place === 0 ? 6 : 9 }, rnd) : [];
          const col = [sl.from || ' ', ...mid, sl.to];
          const seq = dir > 0 ? col : [...col].reverse();
          const k = seq.length - 1;
          const style = {
            '--drum-from': `${dir > 0 ? 0 : -k}lh`, '--drum-to': `${dir > 0 ? -k : 0}lh`,
            '--drum-dur': `${drumTiming(mode, sl.place)}ms`, '--drum-delay': `${delay}ms`,
          } as CSSProperties;
          return (
            <span key={`${i}-${s.n}`} className="drum-reel">
              <span className={`drum-col ${mode}`} style={style}>{seq.map((d, j) => <span key={j}>{d}</span>)}</span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
