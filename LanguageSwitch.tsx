import { useI18n } from './index';

export function LanguageSwitch() {
  const { t, script, setScript } = useI18n();
  return (
    <div role="group" aria-label={t('settings_language')} style={{ display: 'flex', gap: 8 }}>
      <button type="button" aria-pressed={script === 'latn'} onClick={() => setScript('latn')}>
        {t('lang_latn')}
      </button>
      <button type="button" aria-pressed={script === 'cyrl'} onClick={() => setScript('cyrl')}>
        {t('lang_cyrl')}
      </button>
    </div>
  );
}
