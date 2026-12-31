// The chosen theme, before the first paint. `Theme` in libs/shared/shell writes it.
try {
  const theme = localStorage.getItem('theme');
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme;
  }
} catch {
  // Blocked storage: the system decides.
}
