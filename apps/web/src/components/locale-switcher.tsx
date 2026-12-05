import { getLocale, getTranslations } from 'next-intl/server';
import { setLocaleAction } from '@/app/actions/locale';

export async function LocaleSwitcher() {
  const locale = await getLocale();
  const t = await getTranslations('locale');
  const next = locale === 'en' ? 'fil' : 'en';
  return (
    <form action={setLocaleAction}>
      <input type="hidden" name="locale" value={next} />
      <button
        type="submit"
        className="min-h-touch min-w-touch rounded-lg px-3 text-sm font-semibold text-brand hover:bg-surface-muted"
      >
        <span className="sr-only">{t('switchLabel')} </span>
        <span lang={next}>{t(next)}</span>
      </button>
    </form>
  );
}
