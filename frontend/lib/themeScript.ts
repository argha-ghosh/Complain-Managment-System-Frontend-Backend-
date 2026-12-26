// Plain module (not "use client") so the root layout gets the actual string

/** Runs before the page paints (see layout.tsx) so there is no flash of the wrong theme. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||((!t||t==='system')&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.dataset.sidebar=localStorage.getItem('sidebar')==='collapsed'?'collapsed':'open';}catch(e){}})();`;
