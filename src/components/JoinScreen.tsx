// Player / Join / 375: вход в кампанию по коду мастера. Персонаж входит как есть (В7 А). Figma «05 Экраны — мастер», 476:2375.
// С сервером (api) — карточка по функции campaign_preview, вход по join_campaign; без сервера — демо-кампания K7M4QX.
import { useEffect, useState } from 'react';
import type { Character } from '../data/types';
import { LEVELS } from '../engine/create';
import { normCode } from '../engine/gm';
import { CAMPAIGN } from '../gm/demo';
import type { CampaignPreview, JoinApi } from '../store/supabase';
import { ActionBar, Hint, KeyValueRow, ListRow, PageHeader } from './kit';
import { SectionHead } from './sheet';
import { Icon } from '../ui/icons';

const levelName = (c: Character) => LEVELS.find(l => l.id === c.level)?.name;
/** Демо-кампания по коду (без сервера). */
export const findCampaign = (code: string) => (normCode(code) === CAMPAIGN.code ? CAMPAIGN : null);
const DEMO_PREVIEW: CampaignPreview = { name: CAMPAIGN.name, rules: CAMPAIGN.rules, level: CAMPAIGN.level, players: 3 };
const playersText = (p: CampaignPreview) => [String(p.players), p.level && `уровень ${p.level}`].filter(Boolean).join(' · ');

export function JoinScreen({ list, onBack, onNew, onJoin, api, beforeJoin }: {
  list: Character[]; onBack: () => void; onNew: () => void; onJoin: (c: Character) => void;
  api?: JoinApi; beforeJoin?: (c: Character) => Promise<void>;
}) {
  const [code, setCode] = useState('');
  const chars = list.filter(c => !c.draft);
  const [pick, setPick] = useState<string | undefined>(chars[0]?.id);
  useEffect(() => { if (!pick && chars[0]) setPick(chars[0].id); }, [pick, chars]);
  const full = normCode(code).length === 6;
  // undefined — карточки нет (код не полный или нет сети); null — кампании с таким кодом нет.
  const [preview, setPreview] = useState<CampaignPreview | null | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  useEffect(() => {
    setError(undefined);
    if (!full) { setPreview(undefined); return; }
    if (!api) { setPreview(findCampaign(code) ? DEMO_PREVIEW : null); return; }
    let on = true; setPreview(undefined);
    api.preview(code).then(p => { if (on) setPreview(p); }).catch(() => {});
    return () => { on = false; };
  }, [code, full, api]);
  const chosen = chars.find(c => c.id === pick);
  const status = (c: Character) => (c.campaignId ? 'в кампании' : 'без мастера');
  const join = async () => {
    if (!chosen) return;
    if (!api) { onJoin({ ...chosen, campaignId: CAMPAIGN.id }); return; }
    setBusy(true); setError(undefined);
    try {
      await beforeJoin?.(chosen);
      const r = await api.join(code, chosen.id);
      if (r.campaignId) onJoin({ ...chosen, campaignId: r.campaignId }); else setError(r.error);
    } finally { setBusy(false); }
  };
  return (
    <div className="screen">
      <PageHeader title="Кампания" onBack={onBack} />
      <main className="screen-content">
        <label className={`input-field${preview === null ? ' error' : ''}`}>
          <input value={code} aria-label="Код кампании — у мастера" autoCapitalize="characters" autoComplete="off" onChange={e => setCode(normCode(e.target.value))} />
          <span className="helper sans-caption">{preview === null ? 'Кампании с таким кодом нет' : 'Код кампании — у мастера'}</span>
        </label>
        {preview && <section className="block">
          <SectionHead title="Кампания" />
          <div className="card-content kv">
            <KeyValueRow k="Название" value={preview.name} />
            <KeyValueRow k="Правила" value={preview.rules} />
            <KeyValueRow k="Игроки" value={playersText(preview)} />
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
      <ActionBar count={0} warning={error} onReset={() => {}} onSave={() => { void join(); }}
        labels={{ reset: '', save: 'Присоединиться', resetDisabled: true, saveDisabled: busy || !full || preview === null || !chosen }} />
    </div>
  );
}
