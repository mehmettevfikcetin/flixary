const KEY = 'flixary-theme';
export const THEMES = [
  { value: 'dark', label: 'Koyu', hint: 'Karanlık salon' },
  { value: 'light', label: 'Açık', hint: 'Gündüz seansı' },
  { value: 'system', label: 'Cihazla aynı', hint: 'Telefonun ya da bilgisayarın ayarını izler' },
];

export const getTheme = () => {
  try { return localStorage.getItem(KEY) ?? 'dark'; } catch { return 'dark'; }
};

const systemLight = matchMedia('(prefers-color-scheme: light)');

export const applyTheme = (theme = getTheme()) => {
  const light = theme === 'light' || (theme === 'system' && systemLight.matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#e9e9e9' : '#1f1f1f');
};

export const setTheme = (theme) => {
  try { localStorage.setItem(KEY, theme); } catch { /* özel pencerede kaydedilemeyebilir */ }
  applyTheme(theme);
};

systemLight.addEventListener('change', () => applyTheme());
