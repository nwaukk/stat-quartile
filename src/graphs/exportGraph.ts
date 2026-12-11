export function exportSvgElement(svgEl: SVGSVGElement, filename: string): void {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  const computed = getComputedStyle(document.documentElement);
  const bg = computed.getPropertyValue('--graph-bg').trim() || '#ffffff';
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.style.backgroundColor = bg;
  clone.style.fontFamily = "'DM Sans', system-ui, sans-serif";

  const serialised = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([serialised], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.svg') ? filename : `${filename}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportSvgAsPng(
  svgEl: SVGSVGElement,
  filename: string,
  extraOverlaySvg?: SVGSVGElement | null,
): void {
  const rect = svgEl.getBoundingClientRect();
  const w = Math.max(300, Math.round(rect.width));
  const h = Math.max(200, Math.round(rect.height));

  const wrapper = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  wrapper.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  wrapper.setAttribute('width', String(w));
  wrapper.setAttribute('height', String(h));
  wrapper.setAttribute('viewBox', `0 0 ${w} ${h}`);

  const computed = getComputedStyle(document.documentElement);
  const bg = computed.getPropertyValue('--graph-bg').trim() || '#ffffff';

  const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bgRect.setAttribute('width', String(w));
  bgRect.setAttribute('height', String(h));
  bgRect.setAttribute('fill', bg);
  wrapper.appendChild(bgRect);

  for (const child of Array.from(svgEl.children)) {
    wrapper.appendChild(child.cloneNode(true));
  }
  if (extraOverlaySvg) {
    for (const child of Array.from(extraOverlaySvg.children)) {
      wrapper.appendChild(child.cloneNode(true));
    }
  }

  const serialised = new XMLSerializer().serializeToString(wrapper);
  const svgBlob = new Blob([serialised], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = w * 2;
    canvas.height = h * 2;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(2, 2);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) {
          const pngUrl = URL.createObjectURL(pngBlob);
          const a = document.createElement('a');
          a.href = pngUrl;
          a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
          a.click();
          URL.revokeObjectURL(pngUrl);
        }
      }, 'image/png');
    }
    URL.revokeObjectURL(url);
  };
  img.src = url;
}
