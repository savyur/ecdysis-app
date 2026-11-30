// Экраны-режимы из MenuSheet (П2): PageHeader и Content. Без StatusBar и TabBar.
import type { Character } from '../data/types';
import { PageHeader, ListRow, Message } from './kit';
import { levelText } from './sheet';

export type Page = 'log' | 'characters' | 'settings';
const TITLE: Record<Page, string> = { log: 'Журнал', characters: 'Персонажи', settings: 'Настройки' };

export function PageScreen({ page, c, onBack }: { page: Page; c: Character; onBack: () => void }) {
  return (
    <div className="screen">
      <PageHeader title={TITLE[page]} onBack={onBack} />
      <main className="screen-content">
        {page === 'characters'
          ? <div className="card-content"><ListRow name={c.name} details={[c.profession, levelText(c)].filter(Boolean).join(' · ')} divider={false} onClick={onBack} /></div>
          : <Message title="Экран в работе" text="Появится следующими шагами." />}
      </main>
    </div>
  );
}
