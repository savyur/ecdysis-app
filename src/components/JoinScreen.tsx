// Player / Join / 375: вход в кампанию по коду мастера. Шаг 1 — без сервера: известна только демо-кампания.
// Персонаж входит как есть (В7 А). Figma «05 Экраны — мастер», 476:2375.
import { useState } from 'react';
import type { Character } from '../data/types';
import { LEVELS } from '../engine/create';
import { normCode } from '../engine/gm';
import { CAMPAIGN } from '../gm/demo';
import { ActionBar, Hint, KeyValueRow, ListRow, PageHeader } from './kit';
import { SectionHead } from './sheet';
import { Icon } from '../ui/icons';

const levelName = (c: Character) => LEVELS.find(l => l.id === c.level)?.name;
const status = (c: Character) => (c.campaignId === CAMPAIGN.id ? 'в кампании' : 'без мастера');
/** Демо-кампания по коду; другого кода без сервера нет. */
export const findCampaign = (code: string) => (normCode(code) === CAMPAIGN.code ? CAMPAIGN : null);

export function JoinScreen({ list, onBack, onNew, onJoin }: { list: Character[]; onBack: () => void; onNew: () => void; onJoin: (c: Character) => void }) {
  const [code, setCode] = useState('');
  const chars = list.filter(c => !c.draft);
  const [pick, setPick] = useState<string | undefined>(chars[0]?.id);
  const campaign = findCampaign(code);
  const full = normCode(code).length === 6;
  const chosen = chars.find(c => c.id === pick);
  return (
    <div className="screen">
      <PageHeader title="Кампания" onBack={onBack} />
      <main className="screen-content">
        <label className={`input-field${full && !campaign ? ' error' : ''}`}>
          <input value={code} aria-label="Код кампании — у мастера" autoCapitalize="characters" autoComplete="off" onChange={e => setCode(normCode(e.target.value))} />
          <span className="helper sans-caption">{full && !campaign ? 'Кампании с таким кодом нет' : 'Код кампании — у мастера'}</span>
        </label>
        {campaign && <section className="block">
          <SectionHead title="Кампания" />
          <div className="card-content kv">
            <KeyValueRow k="Название" value={campaign.name} />
            <KeyValueRow k="Мастер" value={campaign.master} />
            <KeyValueRow k="Правила" value={campaign.rules} />
            <KeyValueRow k="Игроки" value={`3 · уровень ${campaign.level}`} />
          </div>
        </section>}
        <section className="block">
          <SectionHead title="Персонаж" />
          {chars.length > 0 && <div className="card-content">
            {chars.map((c, i) => <ListRow key={c.id} name={c.name || 'Без имени'} details={[c.profession, levelName(c), status(c)].filter(Boolean).join(' · ')}
              divider={i > 0} role="radio" ariaChecked={c.id === pick} selected={c.id === pick} onClick={() => setPick(c.id)} />)}
          </div>}
          <button className="button slot sans-button" onClick={onNew}><Icon name="ui/plus" size={20} />Новый персонаж</button>
          <Hint text="Персонаж входит как есть. Мастер проверит лист и может поправить поля мастера." />
        </section>
      </main>
      <ActionBar count={0} onReset={() => {}} onSave={() => chosen && onJoin({ ...chosen, campaignId: CAMPAIGN.id })}
        labels={{ reset: '', save: 'Присоединиться', resetDisabled: true, saveDisabled: !campaign || !chosen || chosen.campaignId === CAMPAIGN.id }} />
    </div>
  );
}
