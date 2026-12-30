// Story-sized (1080x1920) cards: an invitation, or a received message
export const themes = { Sunset: ['#ff2d74', '#ff8a1f'], Violet: ['#7b2ff7', '#2546ff'], Lime: ['#e8ff3d', '#7ee081'], Night: ['#111118', '#3a3a4a'] };

function lines(g, text, width) {
  const out = [''];
  for (let word of String(text).split(/\s+/)) {
    while (g.measureText(word).width > width) { // break very long words
      let i = 1;
      while (g.measureText(word.slice(0, i + 1)).width <= width) i++;
      out.push(word.slice(0, i)); word = word.slice(i);
    }
    const next = (out.at(-1) + ' ' + word).trim();
    if (g.measureText(next).width > width && out.at(-1)) out.push(word); else out[out.length - 1] = next;
  }
  return out.filter(Boolean).slice(0, 8);
}

export async function drawCard({ prompt, message, link, theme }) {
  await document.fonts.ready;
  const canvas = Object.assign(document.createElement('canvas'), { width: 1080, height: 1920 });
  const g = canvas.getContext('2d'), [from, to] = themes[theme];
  const gradient = (y1, y2) => { const x = g.createLinearGradient(0, y1, 1080, y2); x.addColorStop(0, from); x.addColorStop(1, to); return x; };
  const font = (size, weight = 800) => { g.font = `${weight} ${size}px 'Bricolage Grotesque', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; };
  const write = (rows, y, size, color) => { g.fillStyle = color; rows.forEach((r, i) => g.fillText(r, 540, y + i * size * 1.2)); };
  const onTheme = theme === 'Lime' ? '#0b0b0f' : '#fff';

  g.fillStyle = gradient(0, 1920); g.fillRect(0, 0, 1080, 1920);
  font(60);
  const head = lines(g, prompt, 740), headHeight = 140 + head.length * 72;
  font(54, 700);
  const body = message ? lines(g, message, 740) : ['send me anything,', 'I won’t see your name'];
  const bodyHeight = 180 + body.length * 65, top = (1920 - headHeight - bodyHeight) / 2 - 80;

  g.save();
  g.beginPath(); g.roundRect(100, top, 880, headHeight + bodyHeight, 56); g.clip();
  g.fillStyle = '#fff'; g.fillRect(100, top, 880, headHeight + bodyHeight);
  g.fillStyle = gradient(top, top + headHeight); g.fillRect(100, top, 880, headHeight);
  g.restore();
  font(60); write(head, top + 106, 60, onTheme);
  font(54, 700); write(body, top + headHeight + 122, 54, message ? '#0b0b0f' : '#8a8a96');

  const below = top + headHeight + bodyHeight;
  font(44, 700); write([message ? 'send me a message too' : 'tap the link to reply'], below + 110, 44, onTheme);
  font(40, 700); write(lines(g, link.replace(/^https?:\/\//, ''), 900), below + 190, 40, onTheme);
  font(32, 700); write(['Anonichat by WasiuTech'], 1830, 32, onTheme);
  return new Promise(done => canvas.toBlob(done, 'image/png'));
}
