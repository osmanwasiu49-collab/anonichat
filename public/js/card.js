// Draws a story-sized image of the owner's prompt and link, then shares or downloads it
export async function shareCard(profile, link) {
  await document.fonts.ready;
  const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1920 }), g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 1080, 1920);
  bg.addColorStop(0, '#e8ff3d'); bg.addColorStop(1, '#d4f000');
  g.fillStyle = bg; g.fillRect(0, 0, 1080, 1920);
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(90, 560, 900, 700, 60); g.fill();
  const write = (text, y, size, color, weight = 700) => {
    g.font = `${weight} ${size}px 'Bricolage Grotesque', sans-serif`; g.fillStyle = color; g.textAlign = 'center';
    let line = '';
    for (const word of text.split(' ')) {
      if (g.measureText(line + word).width > 760 && line) { g.fillText(line.trim(), 540, y, 800); y += size * 1.25; line = ''; }
      line += word + ' ';
    }
    g.fillText(line.trim(), 540, y, 800);
  };
  write('Anonichat', 300, 90, '#0b0b0f');
  write(profile.bio || 'Send me an anonymous message', 750, 72, '#171525');
  write('I won’t see your name', 1170, 42, '#2546ff', 600);
  write(link.replace(/^https?:\/\//, ''), 1450, 44, '#0b0b0f', 600);
  write('By WasiuTech', 1820, 36, '#44461a', 600);
  const file = new File([await new Promise(r => c.toBlob(r))], 'anonichat.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], text: link }).catch(() => {});
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
