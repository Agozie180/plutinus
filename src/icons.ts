const paths = {
  snow: '<path d="M12 2v20M4 7l16 10M20 7 4 17M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4m10 14-1-4 4-1M4 14l4 1-1 4m10-14-1 4 4 1"/>',
  home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12m0-12H8a2.5 2.5 0 1 1 2.4-3.3L12 8Zm0 0h4a2.5 2.5 0 1 0-2.4-3.3L12 8Z"/>',
  wallet: '<path d="M20 8V6a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h14a1 1 0 0 1 1 1v7a2 2 0 0 1-2 2H6a3 3 0 0 1-3-3V7m18 6h-4a2 2 0 0 0 0 4h4"/><path d="M17 15h.01"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  star: '<path d="m12 3 2.5 5.5 6 .8-4.4 4.3 1 6.1-5.1-2.9-5.1 2.9 1-6.1L3.5 9.3l6-.8z"/>',
  sparkle: '<path d="M12 2.5c.6 5.2 3.3 8 8.5 8.5-5.2.6-7.9 3.3-8.5 8.5-.6-5.2-3.3-7.9-8.5-8.5 5.2-.5 7.9-3.3 8.5-8.5ZM20 16v6m-3-3h6"/>',
  light: '<path d="M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-.7.6-1 1.1-1 2H9c0-.9-.3-1.4-1-2Z"/>',
  external: '<path d="M13 5h6v6m0-6-9 9m7-1v6H5V7h6"/>',
  drop: '<path d="M12 2c-3 4.3-7 8.2-7 12a7 7 0 0 0 14 0c0-3.8-4-7.7-7-12Z"/><path d="M8 14a4 4 0 0 0 4 4"/>',
  sound: '<path d="m11 5-6 4H2v6h3l6 4V5zm4 4a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  mute: '<path d="m11 5-6 4H2v6h3l6 4V5zm5 4 6 6m0-6-6 6"/>',
};

export function icon(name: keyof typeof paths, size = 20) {
  return '<svg aria-hidden="true" width="' + size + '" height="' + size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    paths[name] + '</svg>';
}
