import type { Language } from '../i18n';

export const Flag = ({ language }: { language: Language }) => (
  <svg className="flag" viewBox="0 0 60 40" width="27" height="18" aria-hidden="true">
    {language === 'hu' ? (
      <>
        <path fill="#fff" d="M0 0h60v40H0z" />
        <path fill="#ce2939" d="M0 0h60v13.330H0z" />
        <path fill="#477050" d="M0 26.670h60V40H0z" />
      </>
    ) : (
      <>
        <path fill="#1f3b7a" d="M0 0h60v40H0z" />
        <path stroke="#fff" strokeWidth="8" d="M0 0L60 40M60 0L0 40" />
        <path stroke="#cf2b3a" strokeWidth="3" d="M0 0L60 40M60 0L0 40" />
        <path stroke="#fff" strokeWidth="13" d="M30 0V40M0 20H60" />
        <path stroke="#cf2b3a" strokeWidth="8" d="M30 0V40M0 20H60" />
      </>
    )}
  </svg>
);
