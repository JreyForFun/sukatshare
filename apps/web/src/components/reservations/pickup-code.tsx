import { useTranslations } from 'next-intl';
import { create } from 'qrcode';

/** Large pickup code (spelled out for screen readers) plus a QR code drawn as SVG. */
/** QR spec quiet zone, in modules. */
const QUIET = 4;

export function PickupCode({ code }: { code: string }) {
  const t = useTranslations('reservations');
  const qr = create(code, { errorCorrectionLevel: 'M' }).modules;
  let path = '';
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) if (qr.get(r, c)) path += `M${c} ${r}h1v1h-1z`;
  }
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div>
        <p className="text-sm font-semibold text-muted">{t('codeLabel')}</p>
        <p className="font-mono text-4xl font-bold tracking-[0.3em]">
          <span aria-hidden="true" data-pickup-code="">
            {code}
          </span>
          <span className="sr-only">{code.split('').join(' ')}</span>
        </p>
        <p className="text-sm text-muted">{t('codeHint')}</p>
      </div>
      <svg
        role="img"
        aria-label={t('qrLabel')}
        viewBox={`-${QUIET} -${QUIET} ${qr.size + QUIET * 2} ${qr.size + QUIET * 2}`}
        shapeRendering="crispEdges"
        className="size-40 rounded forced-color-adjust-none"
      >
        {/* Literal colours and a 4-module quiet zone so scanners work in any theme. */}
        <rect
          x={-QUIET}
          y={-QUIET}
          width={qr.size + QUIET * 2}
          height={qr.size + QUIET * 2}
          fill="#fff"
        />
        <path d={path} fill="#000" />
      </svg>
    </div>
  );
}
