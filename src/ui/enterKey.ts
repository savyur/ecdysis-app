// Enter в поле ввода нажимает основную кнопку (primary) своей шторки или экрана (тест 2 декабря).
// В форме (вход) Enter уже отправляет форму; кнопки и textarea не трогаем.
export function enterTarget(input: HTMLElement): HTMLButtonElement | null {
  if (input.closest('form')) return null;
  const scope = input.closest('.sheet') ?? input.closest('.screen');
  if (!scope) return null;
  const all = Array.from(scope.querySelectorAll<HTMLButtonElement>('.button.primary'));
  const btn = all.filter(b => !b.disabled).at(-1);
  return btn ?? null;
}

export function installEnterKey(doc: Document = document) {
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.isComposing || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target as HTMLElement | null;
    if (!t || t.tagName !== 'INPUT') return;
    const btn = enterTarget(t);
    if (!btn) return;
    e.preventDefault();
    btn.click();
  };
  doc.addEventListener('keydown', onKey);
  return () => doc.removeEventListener('keydown', onKey);
}
