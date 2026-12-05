// Дашборд мастера, ноутбук 1440. live — кампания на сервере (С2); без него — демо-кампания.
// Вкладки TopBar: Стол · Бой · Противники · Журнал · Кампания.
// Экраны: GM / Table, GM / Character, GM / Combat (заглушка), ConflictSheet. Figma «05 Экраны — мастер», 4 декабря.
import { useCallback, useEffect, useRef, useState } from 'react';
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
import type { LiveFeedRow, LiveSource } from './live';
import { STEP_TAG } from '../components/RollSheet';
import './gm.css';

const pad2 = (n: number) => (n === 100 ? '100' : String(n).padStart(2, '0'));
const timeOf = (iso: string) => hhmm(new Date(iso));
/** Строка ленты из журнала игрока: «Ближний бой 60 · 14:06» и Tag «34 · Успех». */
function feedRow(r: LiveFeedRow, who: string) {
  const e = r.e;
  const roll = e.kind !== 'edit' && e.result !== undefined && e.step;
  return {
    id: r.id, name: r.hidden ? 'Мастер · скрыто' : who,
    details: [roll ? `${e.what} ${e.target ?? ''}`.trim() : [e.what, e.details].filter(Boolean).join(' · '), timeOf(e.at)].join(' · '),
    tag: roll && e.step ? { tone: STEP_TAG[e.step].tone, label: `${pad2(e.result!)} · ${STEP_TAG[e.step].label}` } : undefined,
  };
}

const SOON: Partial<Record<GMTab, string>> = { enemies: 'Противники', log: 'Журнал', campaign: 'Кампания' };

export function GMApp({ live }: { live?: LiveSource } = {}) {
  const [tab, setTab] = useState<GMTab>('table');
  const [party, setParty] = useState(() => (live ? [] : demoParty()));
  const owners = useRef<Record<string, string>>({});
  const [liveFeed, setLiveFeed] = useState<LiveFeedRow[]>([]);
  const [online, setOnline] = useState<string[]>([]);
  const camp = live ? { name: live.campaign.name, code: live.campaign.code, rules: live.campaign.rules === 'advanced' ? 'Усложнённые' : 'Основные' } : CAMPAIGN;
  const [open, setOpen] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState(() => (live ? [] : DEMO_CONFLICTS));
  const [conflictOpen, setConflictOpen] = useState(false);
  const [edits, setEdits] = useState<SessionEdit[]>(() => (live ? [] : DEMO_EDITS));
  const [requests, setRequests] = useState<RollRequest[]>(() => (live ? [] : DEMO_REQUESTS));
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [scene, setScene] = useState<typeof SCENE | null>(() => (live ? null : SCENE));
  const [sync, setSync] = useState(() => (live ? hhmm() : '14:06'));
  const [free, setFree] = useState(false);
  const [effectAll, setEffectAll] = useState(false);
  const touch = () => setSync(hhmm());
  // Живые данные: партия и лента с сервера, обновление по Realtime; последний бросок карточки — из ленты.
  const loadParty = useCallback(() => {
    if (!live) return;
    live.party().then(list => {
      owners.current = Object.fromEntries(list.map(m => [m.c.id, m.owner]));
      setParty(list.map(m => ({ c: m.c, online: false })));
    }).catch(() => setSync('нет сети'));
  }, [live]);
  const loadFeed = useCallback(() => { if (live) live.feed().then(setLiveFeed).catch(() => {}); }, [live]);
  useEffect(() => {
    if (!live) return;
    loadParty(); loadFeed();
    return live.subscribe({ party: loadParty, feed: loadFeed, online: setOnline });
  }, [live, loadParty, loadFeed]);
  const save = useRef<Record<string, number>>({});
  const updateChar = useCallback((id: string, f: (x: Character) => Character) => {
    setParty(p => p.map(s => {
      if (s.c.id !== id) return s;
      const c = { ...f(s.c), updatedAt: new Date().toISOString() };
      if (live) {
        // Правка уходит на сервер через 400 мс после последнего нажатия.
        clearTimeout(save.current[id]);
        save.current[id] = window.setTimeout(() => { live.save({ c, owner: owners.current[id] }).then(() => setSync(hhmm())).catch(() => setSync('не отправлено')); }, 400);
      }
      return { ...s, c };
    }));
    if (!live) setSync(hhmm());
  }, [live]);
  // Карточки: «в сети» — присутствие в канале кампании; последний бросок — свежая запись ленты персонажа.
  const seats = live ? party.map(s => {
    const r = liveFeed.find(x => x.characterId === s.c.id && !x.hidden && x.e.kind !== 'edit' && x.e.step && x.e.result !== undefined);
    return { ...s, online: online.includes(s.c.id), last: r ? { what: `${r.e.what}${r.e.target ? ` · цель ${r.e.target}` : ''}`, roll: r.e.result!, step: r.e.step!, at: timeOf(r.e.at) } : undefined };
  }) : party;
  const feed = live ? liveFeed.map(r => feedRow(r, party.find(s => s.c.id === r.characterId)?.c.name ?? 'Игрок')) : DEMO_FEED;
  const seat = open ? seats.find(s => s.c.id === open) : undefined;
  const conflictWho = party.find(s => s.c.id === conflicts[0]?.charId)?.c.name ?? '';

  const request = (charId: string, skillId: string, value: number) => {
    const s = party.find(x => x.c.id === charId); if (!s) return;
    const mods = skillMods(s.c, skillId);
    const mod = mods.reduce((a, m) => a + m.value, 0);
    setRequests(r => [{ id: `r-${Date.now()}`, charId, who: s.c.name, what: SKILL_BY_ID[skillId]?.name ?? skillId, target: Math.max(1, Math.min(95, value + mod)),
      mod: mod ? { source: mods.map(m => m.source).join(', '), value: mod } : undefined, at: hhmm() }, ...r]);
    touch();
  };
  const finishScene = () => { party.forEach(s => updateChar(s.c.id, endScene)); setScene(null); touch(); };
  const resolve = (picks: Record<string, ConflictPick>) => {
    for (const k of conflicts) updateChar(k.charId, c => resolveConflict(c, k, picks[k.id] ?? 'here'));
    setConflicts([]); setConflictOpen(false);
  };
  const giveAll = (e: Effect) => { party.forEach((s, i) => updateChar(s.c.id, c => addState(c, { ...e, id: `${e.id}-${i}` }).c)); touch(); };

  const side = tab === 'combat'
    ? <section className="block"><SectionHead title="Лента" /><div className="card-content"><ListRow name="Бой ещё не начат" details="броски сцены появятся здесь" divider={false} /></div></section>
    : <>
      <section className="block">
        <SectionHead title="Лента" />
        <div className="card-content">{feed.length ? feed.map((f, i) => <ListRow key={f.id} name={f.name} details={f.details} divider={i > 0} meta={f.tag && <Tag {...f.tag} />} />) : <Message title="Бросков пока нет" />}</div>
      </section>
      <section className="block">
        <SectionHead title="Быстрые действия" />
        <div className="quick">
          <button className="button sans-button" onClick={() => setFree(true)}>Бросок</button>
          <button className="button sans-button" onClick={() => setFree(true)}>Скрытый бросок</button>
          <button className="button sans-button wide" onClick={() => setEffectAll(true)}>Воздействие</button>
        </div>
        <Hint text="Воздействие получает вся партия. Урон, трещина, воспоминание и запрос броска — на экране персонажа." />
      </section>
    </>;

  let main;
  if (tab === 'table' && seat) {
    main = <CharacterView key={seat.c.id} seat={seat} edits={edits} notes={notes[seat.c.id] ?? ''} enemies={live ? [] : DEMO_ENEMIES}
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
            {seats.map(s => <GMCharacterCard key={s.c.id} seat={s} conflicts={conflicts.filter(k => k.charId === s.c.id).length} onOpen={() => setOpen(s.c.id)} />)}
            <div className="invite">
              <button className="button slot sans-button" onClick={() => { try { navigator.clipboard?.writeText(camp.code).catch(() => {}); } catch { /* нет доступа к буферу */ } }}>
                <Icon name="ui/plus" size={20} />Пригласить игрока</button>
              <Hint text={`Код кампании ${camp.code}. Игрок вводит его на экране «Персонажи».`} />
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
      <TopBar campaign={camp.name} role={`Мастер · ${camp.rules.toLowerCase()} правила`} tab={tab} onTab={t => { setTab(t); if (t !== 'table') setOpen(null); }}
        sync={/\d/.test(sync) ? `Сохранено ${sync}` : sync[0].toUpperCase() + sync.slice(1)} conflicts={new Set(conflicts.map(k => k.charId)).size} onConflicts={() => setConflictOpen(true)} />
      <main className="gm-body">{main}</main>
      {conflictOpen && conflicts.length > 0 && <ConflictSheet who={conflictWho} since={CONFLICT_SINCE} list={conflicts} onClose={() => setConflictOpen(false)} onDone={resolve} />}
      {free && <FreeRollSheet onClose={() => setFree(false)} />}
      {effectAll && <EffectPicker onClose={() => setEffectAll(false)} onSave={giveAll} onRemove={() => {}} />}
    </div>
  );
}
