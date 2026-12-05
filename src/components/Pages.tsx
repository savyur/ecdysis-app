// Экраны-режимы из MenuSheet (П2): PageHeader и Content. Без StatusBar и TabBar.
import { useState } from 'react';
import type { Character, RollLogEntry, RulesVersion } from '../data/types';
import type { Settings, Theme } from '../store/settings';
import { CheckRow, KeyValueRow, PageHeader, ListRow, Message, Segment } from './kit';
import { SectionHead, Group } from './sheet';
import { StepTag } from './RollSheet';

export type Page = 'log' | 'settings';
const TITLE: Record<Page, string> = { log: 'Журнал', settings: 'Настройки' };

export interface SettingsProps { settings: Settings; onRules: (r: RulesVersion) => void; onTheme: (t: Theme) => void; onFastRolls: (v: boolean) => void; onDelete: () => void; email?: string; onSignOut?: () => void; sync?: string }

export function PageScreen({ page, c, log = [], onBack, settings }: { page: Page; c: Character; log?: RollLogEntry[]; onBack: () => void; settings?: SettingsProps }) {
  return (
    <div className="screen">
      <PageHeader title={TITLE[page]} onBack={onBack} />
      <main className="screen-content">
        {page === 'log' ? <LogDays log={log} />
          : page === 'settings' && settings ? <SettingsBlocks c={c} {...settings} />
          : <Message title="Экран в работе" text="Появится следующими шагами." />}
      </main>
    </div>
  );
}

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Заголовок дня: «Сегодня», «Вчера», «21 ноября» (другой год — с годом). */
export function dayTitle(d: Date, now = new Date()): string {
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (dayKey(d) === dayKey(now)) return 'Сегодня';
  if (dayKey(d) === dayKey(y)) return 'Вчера';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : ''}`;
}

/** Дни от новых к старым, строки внутри дня — от новых к старым. */
export function groupByDay(log: RollLogEntry[], now = new Date()): { title: string; entries: RollLogEntry[] }[] {
  const out: { key: string; title: string; entries: RollLogEntry[] }[] = [];
  for (const e of [...log].sort((a, b) => (a.at < b.at ? 1 : -1))) {
    const d = new Date(e.at); const key = dayKey(d);
    const last = out[out.length - 1];
    if (last?.key === key) last.entries.push(e); else out.push({ key, title: dayTitle(d, now), entries: [e] });
  }
  return out;
}

const time = (iso: string) => { const d = new Date(iso); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** Details строки: бросок — «34 из 60 · Ситуация +10 · 22:41»; правка — что изменилось и время. */
export function logDetails(e: RollLogEntry): string {
  const parts = e.kind !== 'edit' && e.result !== undefined
    ? [`${e.result === 100 ? '100' : String(e.result).padStart(2, '0')} из ${e.target}`, ...(e.modifiers ?? []).map(m => `${m.source} ${sign(m.value)}`)]
    : e.details ? [e.details] : [];
  return [...parts, time(e.at)].join(' · ');
}

/** RollLog: дни на рельсе (RailTrack), в каждом Group с ListRow lines=two; справа Tag исхода. */
function LogDays({ log }: { log: RollLogEntry[] }) {
  const days = groupByDay(log.filter(e => !e.hidden));
  if (!days.length) return <div className="card-content"><Message title="Записей пока нет" /></div>;
  return <div className="log-days">
    {days.map((d, i) => (
      <div className="log-day" key={d.title}>
        <span className={`rail-track${i === days.length - 1 ? ' end' : ''}`} aria-hidden="true"><span className="node" /><span className="line" /></span>
        <Group id={`log:${d.title}`} title={d.title}>
          <div className="card-content">
            {d.entries.map((e, n) => <ListRow key={e.id} name={e.what} details={logDetails(e)} divider={n > 0}
              meta={e.step ? <StepTag s={e.step} /> : undefined} />)}
          </div>
        </Group>
      </div>
    ))}
  </div>;
}

export const RULES_NOTE = 'Усложнённые: Навык забирает столько Аспекта, каков номер ступени; Аспект от 12 даёт трещину.';
export const DELETE_WARNING = 'Персонаж и его журнал удалятся. Нажмите «Удалить персонажа» ещё раз.';
const savedAt = (iso: string) => { const d = new Date(iso); return isNaN(d.getTime()) ? 'Сохранено на телефоне' : `Сохранено в ${time(iso)}`; };

export const MOTION_NOTE = 'Все анимации мгновенные: бросок, числа, шторки.';
/** Player / Settings: «ПРАВИЛА», «ТЕМА», «АНИМАЦИИ», «АККАУНТ», «ПЕРСОНАЖ». Правки сразу; удаление в два нажатия, уход с экрана сбрасывает первое. */
function SettingsBlocks({ c, settings, onRules, onTheme, onFastRolls, onDelete, email, onSignOut, sync }: { c: Character } & SettingsProps) {
  const [armed, setArmed] = useState(false);
  const systemNight = typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;
  return <>
    <section className="block">
      <SectionHead title="Правила" />
      <Segment label="Правила" value={settings.rules} onChange={onRules} options={[{ value: 'basic', label: 'Базовые' }, { value: 'advanced', label: 'Усложнённые' }]} />
      <span className="sans-caption muted">{RULES_NOTE}</span>
    </section>
    <section className="block">
      <SectionHead title="Тема" />
      <Segment label="Тема" value={settings.theme ?? (systemNight ? 'night' : 'day')} onChange={onTheme} options={[{ value: 'day', label: 'День' }, { value: 'night', label: 'Ночь' }]} />
    </section>
    <section className="block">
      <SectionHead title="Анимации" />
      <CheckRow label="Быстрые броски" checked={!!settings.fastRolls} onChange={onFastRolls} />
      <span className="sans-caption muted">{MOTION_NOTE}</span>
    </section>
    <section className="block">
      <SectionHead title="Аккаунт" />
      <KeyValueRow k="Почта" value={email ?? "Без входа"} />
      <KeyValueRow k="Синхронизация" value={sync ?? savedAt(c.updatedAt)} />
      <button className="button sans-button" disabled={!onSignOut} onClick={onSignOut}>Выйти из аккаунта</button>
    </section>
    <section className="block">
      <SectionHead title="Персонаж" />
      {armed && <span className="sans-caption warning">{DELETE_WARNING}</span>}
      <button className={`button sans-button${armed ? ' signal' : ''}`} onClick={() => { if (armed) onDelete(); else setArmed(true); }}>Удалить персонажа</button>
    </section>
  </>;
}
