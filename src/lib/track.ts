/** Події аналітики: GA4 (gtag) і Meta Pixel (fbq). Якщо ID не задані — нічого не відбувається. */
declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

/** Стандартні події Meta Pixel для ключових дій */
const META_STANDARD: Record<string, string> = {
  brief_submit: 'Lead',
  booking_submit: 'Schedule',
  book_click: 'Contact',
  telegram_click: 'Contact',
};

export function track(name: string, params: Record<string, string> = {}, metaEvent?: string) {
  const data = { ...params, page: location.pathname };
  window.gtag?.('event', name, data);
  const std = metaEvent ?? META_STANDARD[name];
  if (window.fbq) {
    if (std) window.fbq('track', std, data);
    window.fbq('trackCustom', name, data);
  }
}

/** Кліки по елементах з data-track="подія" data-track-label="звідки" */
export function initClickTracking() {
  document.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-track]');
    if (!el) return;
    track(el.dataset.track!, { label: el.dataset.trackLabel ?? '', link: el.getAttribute('href') ?? '' });
  });
}
