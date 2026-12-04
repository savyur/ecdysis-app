// Дашборд мастера, ноутбук 1440 (шаг 1: демо-кампания без сервера). Вкладки TopBar: Стол · Бой · Противники · Журнал · Кампания.
// Экраны: GM / Table, GM / Character, GM / Combat (заглушка), ConflictSheet. Figma «05 Экраны — мастер», 4 декабря.
import { useCallback, useState } from 'react';
import type { Character, Effect } from '../data/types';
import { addState } from '../engine/effects';
import { endScene, resolveConflict, upsertEdit, type ConflictPick, type SessionEdit } from '../engine/gm';
import { SKILL_BY_ID } from '../data/skills';
import { Hint, ListRow, Message, Tag } from '../components/kit';
import { SectionHead } from '../components/sheet';
import { FreeRollSheet } from '../components/FreeRollSheet';
import { EffectPicker } from '../components/EffectPicker';
import { Icon } from '../ui/icons';
import { CharacterView, hhmm, skillMods } from './CharacterView';
import { ConflictSheet, EnemyCard, GMCharacterCard, InitCard, TopBar, rollTag, type GMTab } from './parts';
import { CAMPAIGN, CONFLICT_SINCE, DEMO_CONFLICTS, DEMO_EDITS, DEMO_ENEMIES, DEMO_FEED, DEMO_INIT, DEMO_REQUESTS, SCENE, demoParty, type RollRequest } from './demo';
import './gm.css';

const SOON: Partial<Record<GMTab, string>> = { enemies: 'Противники', log: 'Журнал', campaign: 'Кампания' };

export function GMApp() {
  const [tab, setTab] = useState<GMTab>('table');
  const [party, setParty] = useState(demoParty);
  const [open, setOpen] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState(DEMO_CONFLICTS);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [edits, setEdits] = useState<SessionEdit[]>(DEMO_EDITS);
  const [requests, setRequests] = useState<RollRequest[]>(DEMO_REQUESTS);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [scene, setScene] = useState<typeof SCENE | null>(SCENE);
  const [sync, setSync] = useState('14:06');
  const [free, setFree] = useState(false);
  const [effectAll, setEffectAll] = useState(false);
  const touch = () => setSync(hhmm());
  const updateChar = useCallback((id: string, f: (x: Character) => Character) => {
    setParty(p => p.map(s => (s.c.id === id ? { ...s, c: { ...f(s.c), updatedAt: new Date().toISOString() } } : s)));
    setSync(hhmm());
  }, []);
  const seat = open ? party.find(s => s.c.id === open) : undefined;
  const conflictWho = party.find(s => s.c.id === conflicts[0]?.charId)?.c.name ?? '';

  const request = (charId: string, skillId: string, value: number) => {
    const s = party.find(x => x.c.id === charId); if (!s) return;
    const mods = skillMods(s.c, skillId);
    const mod = mods.reduce((a, m) => a + m.value, 0);
    setRequests(r => [{ id: `r-${Date.now()}`, charId, who: s.c.name, what: SKILL_BY_ID[skillId]?.name ?? skillId, target: Math.max(1, Math.min(95, value + mod)),
      mod: mod ? { source: mods.map(m => m.source).join(', '), value: mod } : undefined, at: hhmm() }, ...r]);
    touch();
  };
  const finishScene = () => { setParty(p => p.map(s => ({ ...s, c: endScene(s.c) }))); setScene(null); touch(); };
  const resolve = (picks: Record<string, ConflictPick>) => {
    for (const k of conflicts) updateChar(k.charId, c => resolveConflict(c, k, picks[k.id] ?? 'here'));
    setConflicts([]); setConflictOpen(false);
  };
  const giveAll = (e: Effect) => { setParty(p => p.map((s, i) => ({ ...s, c: addState(s.c, { ...e, id: `${e.id}-${i}` }).c }))); touch(); };

  const side = tab === 'combat'
    ? <section className="block"><SectionHead title="Лента" /><div className="card-content"><ListRow name="Бой ещё не начат" details="броски сцены появятся здесь" divider={false} /></div></section>
    : <>
      <section className="block">
        <SectionHead title="Лента" />
        <div className="card-content">{DEMO_FEED.map((f, i) => <ListRow key={f.id} name={f.name} details={f.details} divider={i > 0} meta={f.tag && <Tag {...f.tag} />} />)}</div>
      </section>
      <section className="block">
        <SectionHead title="Быстрые действия" />
        <button className="button primary sans-button" disabled>Попросить бросок</button>
        <div className="quick">
          <button className="button sans-button" onClick={() => setFree(true)}>Бросок</button>
          <button className="button sans-button" onClick={() => setFree(true)}>Скрытый бросок</button>
          <button className="button sans-button" onClick={() => setEffectAll(true)}>Воздействие</button>
          <button className="button sans-button" disabled>Урон</button>
          <button className="button sans-button" disabled>Трещина</button>
          <button className="button sans-button" disabled>Воспоминание</button>
        </div>
        <Hint text="Воздействие получает вся партия. Урон, трещина, воспоминание и запрос броска — после выбора карточек партии." />
      </section>
    </>;

  let main;
  if (tab === 'table' && seat) {
    main = <CharacterView key={seat.c.id} seat={seat} edits={edits} notes={notes[seat.c.id] ?? ''} enemies={DEMO_ENEMIES}
      onBack={() => setOpen(null)} onUpdate={f => updateChar(seat.c.id, f)} onEdit={e => setEdits(l => upsertEdit(l, e))}
      onNotes={s => setNotes(n => ({ ...n, [seat.c.id]: s }))} onRequest={(id, v) => request(seat.c.id, id, v)} />;
  } else if (tab === 'table') {
    main = <div className="gm-cols table">
      <div className="screen-content gm-col">
        <div className="card-content">
          {scene ? <Message title={`Сцена: ${scene.title}`} text={`с ${scene.since} · воздействия «сцена» снимутся при завершении`} action={{ label: 'Закончить сцену', onClick: finishScene }} />
            : <Message title="Сцена не идёт" text="Воздействия «сцена» снимаются при завершении сцены." action={{ label: 'Начать сцену', onClick: () => setScene({ title: 'Новая сцена', since: hhmm() }) }} />}
        </div>
        <section className="block">
          <SectionHead title="Партия" />
          <div className="party">
            {party.map(s => <GMCharacterCard key={s.c.id} seat={s} conflicts={conflicts.filter(k => k.charId === s.c.id).length} onOpen={() => setOpen(s.c.id)} />)}
            <div className="invite">
              <button className="button slot sans-button" onClick={() => { try { navigator.clipboard?.writeText(CAMPAIGN.code).catch(() => {}); } catch { /* нет доступа к буферу */ } }}>
                <Icon name="ui/plus" size={20} />Пригласить игрока</button>
              <Hint text={`Код кампании ${CAMPAIGN.code}. Игрок вводит его на экране «Персонажи».`} />
            </div>
          </div>
        </section>
        <section className="block">
          <SectionHead title="Запросы бросков" />
          <div className="card-content">
            {requests.length ? requests.map((r, i) => <ListRow key={r.id} name={`${r.who} · ${r.what}`} divider={i > 0}
              details={[`цель ${r.target}`, r.mod && `модификатор ${r.mod.value > 0 ? '+' : '−'}${Math.abs(r.mod.value)} (${r.mod.source})`, r.result ? r.at : `отправлено ${r.at}`].filter(Boolean).join(' · ')}
              meta={<Tag {...(r.result ? rollTag(r.result.roll, r.result.step) : { tone: 'default' as const, label: 'Ждёт' })} />} />)
              : <Message title="Запросов нет" />}
          </div>
        </section>
      </div>
      <div className="screen-content gm-col">{side}</div>
    </div>;
  } else if (tab === 'combat') {
    main = <div className="gm-cols table">
      <div className="screen-content gm-col">
        <div className="soon-block">
          <Message title="Боевые сцены пока не работают" text="Здесь будут инициатива, ходы, противники сцены и урон за ход. Колоду раздаёт приложение, или мастер вводит карты, вытянутые на столе." />
          <div className="row-actions start"><button className="button sans-button" disabled>Раздать колоду</button><button className="button sans-button" disabled>Ввести карты со стола</button></div>
        </div>
        <div className="preview" aria-hidden="true">
          <section className="block"><SectionHead title="Инициатива" /><div className="init-track">{DEMO_INIT.map((k, i) => <InitCard key={k.who} card={k} current={i === 0} />)}</div></section>
          <section className="block"><SectionHead title="Противники сцены" /><div className="party">{DEMO_ENEMIES.map(e => <EnemyCard key={e.id} e={e} />)}</div></section>
        </div>
      </div>
      <div className="screen-content gm-col">{side}</div>
    </div>;
  } else {
    main = <div className="gm-cols table"><div className="screen-content gm-col"><div className="card-content"><Message title={`${SOON[tab]}: экран ещё не собран`} text="Макета пока нет." /></div></div></div>;
  }

  return (
    <div className="gm">
      <TopBar campaign={CAMPAIGN.name} role={`Мастер · ${CAMPAIGN.rules.toLowerCase()} правила`} tab={tab} onTab={t => { setTab(t); if (t !== 'table') setOpen(null); }}
        sync={`Сохранено ${sync}`} conflicts={new Set(conflicts.map(k => k.charId)).size} onConflicts={() => setConflictOpen(true)} />
      <main className="gm-body">{main}</main>
      {conflictOpen && conflicts.length > 0 && <ConflictSheet who={conflictWho} since={CONFLICT_SINCE} list={conflicts} onClose={() => setConflictOpen(false)} onDone={resolve} />}
      {free && <FreeRollSheet onClose={() => setFree(false)} />}
      {effectAll && <EffectPicker onClose={() => setEffectAll(false)} onSave={giveAll} onRemove={() => {}} />}
    </div>
  );
}
