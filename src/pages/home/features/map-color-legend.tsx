import { ChevronDown, ChevronUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useActiveThemeDefinition } from '@/lib/trellis-theme';
import { evaluateScaleColor, formatScaleTickLabel, getScaleLut, normalizeValueToCanonical, type WeatherColorScale } from '@/lib/weather-color-scales';
import { degToCardinal, formatNumericValue, getDisplayUnitMeta, type UnitSystem } from '@/pages/station/features/station-utils';

import type { CustomUnitsConfig } from '@/store/preferences.store';

interface HoverReadout {
  ratio: number; // 0..1
  primary: string;
  secondary?: string;
}

const BAR_HEIGHT = 14;
const INDICATOR_SPACE = 8; // Top headroom for selected-station triangle marker
const CANVAS_HEIGHT = BAR_HEIGHT + INDICATOR_SPACE;

export const MapColorLegend = ({
  scale,
  variableKey,
  variableName,
  rawUnit,
  unitSystem,
  customUnits,
  selectedValue,
}: {
  scale: WeatherColorScale;
  variableKey: string;
  variableName: string;
  rawUnit?: string;
  unitSystem: UnitSystem;
  customUnits?: CustomUnitsConfig;
  selectedValue?: number | null;
}) => {
  const { resolvedMode } = useActiveThemeDefinition();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lutCanvasRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasWidth, setCanvasWidth] = useState(260);
  const [collapsed, setCollapsed] = useState(false);
  const [hover, setHover] = useState<HoverReadout | null>(null);

  const displayMeta = useMemo(
    () => getDisplayUnitMeta(variableKey, rawUnit || scale.canonicalUnit, unitSystem, customUnits),
    [customUnits, rawUnit, scale.canonicalUnit, unitSystem, variableKey]
  );

  const selectedPosition = useMemo(() => {
    if (selectedValue === null || selectedValue === undefined || !Number.isFinite(selectedValue)) return null;
    return evaluateScaleColor(scale, selectedValue, rawUnit).normalizedPosition;
  }, [rawUnit, scale, selectedValue]);

  const selectedFormatted = useMemo(() => {
    if (selectedValue === null || selectedValue === undefined || !Number.isFinite(selectedValue)) return null;
    const converted = displayMeta.convert(selectedValue);
    return `${formatNumericValue(converted, displayMeta.decimals)}${displayMeta.unit ? ` ${displayMeta.unit}` : ''}`;
  }, [displayMeta, selectedValue]);

  // Measure responsive canvas width cleanly via ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el || collapsed) return;

    const updateWidth = () => {
      const w = Math.round(el.clientWidth);
      if (w > 40) setCanvasWidth(w);
    };
    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, [collapsed]);

  // Paint HiDPI legend bar + selected marker + hover crosshair directly on <canvas>
  useEffect(() => {
    if (collapsed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.max(2, Math.ceil(window.devicePixelRatio || 1));
    canvas.width = canvasWidth * dpr;
    canvas.height = CANVAS_HEIGHT * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, canvasWidth, CANVAS_HEIGHT);

    const barY = INDICATOR_SPACE;
    const radius = 4;

    // Clip rounded rectangle for the scale bar
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, barY, canvasWidth, BAR_HEIGHT, radius);
    ctx.clip();

    if (scale.kind === 'bucket') {
      const count = scale.buckets.length;
      const segW = canvasWidth / count;
      const dividerColor = resolvedMode === 'dark' ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.75)';

      scale.buckets.forEach((bucket, idx) => {
        const x = idx * segW;
        ctx.fillStyle = bucket.color;
        ctx.fillRect(x, barY, segW + 0.5, BAR_HEIGHT);
        if (idx > 0) {
          ctx.fillStyle = dividerColor;
          ctx.fillRect(x - 0.5, barY, 1, BAR_HEIGHT);
        }
      });
    } else {
      // Cache the 256x1 offscreen LUT canvas per scale so pointer scrubs only blit + draw crosshair
      const lutKey = scale.kind === 'continuous' && scale.isDynamic ? `${scale.id}:${scale.domain[0]}:${scale.domain[1]}` : scale.id;
      let off = lutCanvasRef.current?.key === lutKey ? lutCanvasRef.current.canvas : null;
      if (!off) {
        const lut = getScaleLut(scale);
        off = document.createElement('canvas');
        off.width = 256;
        off.height = 1;
        const offCtx = off.getContext('2d');
        if (offCtx) {
          const img = offCtx.createImageData(256, 1);
          for (let i = 0; i < 256; i++) {
            const src = i * 3;
            const dst = i * 4;
            img.data[dst] = lut[src];
            img.data[dst + 1] = lut[src + 1];
            img.data[dst + 2] = lut[src + 2];
            img.data[dst + 3] = 255;
          }
          offCtx.putImageData(img, 0, 0);
        }
        lutCanvasRef.current = { key: lutKey, canvas: off };
      }
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, 0, barY, canvasWidth, BAR_HEIGHT);
    }
    ctx.restore();

    // Subtle crisp border around the bar
    ctx.beginPath();
    ctx.roundRect(0.5, barY + 0.5, canvasWidth - 1, BAR_HEIGHT - 1, radius);
    ctx.strokeStyle = resolvedMode === 'dark' ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Selected station position triangle + vertical hairline
    if (selectedPosition !== null) {
      const clampedX = Math.max(4, Math.min(canvasWidth - 4, selectedPosition * canvasWidth));
      const ink = resolvedMode === 'dark' ? '#f8fafc' : '#0f172a';
      const stroke = resolvedMode === 'dark' ? '#0f172a' : '#f8fafc';

      ctx.beginPath();
      ctx.moveTo(clampedX, barY + 1);
      ctx.lineTo(clampedX - 4.5, barY - 6);
      ctx.lineTo(clampedX + 4.5, barY - 6);
      ctx.closePath();
      ctx.fillStyle = ink;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      ctx.fillStyle = ink;
      ctx.fillRect(clampedX - 0.75, barY, 1.5, BAR_HEIGHT);
    }

    // Hover crosshair
    if (hover) {
      const hx = Math.max(1, Math.min(canvasWidth - 1, hover.ratio * canvasWidth));
      ctx.fillStyle = resolvedMode === 'dark' ? 'rgba(255,255,255,0.9)' : 'rgba(15,23,42,0.85)';
      ctx.fillRect(hx - 0.75, barY - 1, 1.5, BAR_HEIGHT + 2);
    }

    ctx.restore();
  }, [canvasWidth, collapsed, hover, resolvedMode, scale, selectedPosition]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / (rect.width || 1)));

      if (scale.kind === 'bucket') {
        const idx = Math.min(scale.buckets.length - 1, Math.floor(ratio * scale.buckets.length));
        const bucket = scale.buckets[idx];
        const minStr = Number.isFinite(bucket.min) ? formatScaleTickLabel(bucket.min, variableKey, scale, unitSystem, customUnits) : '';
        const maxStr = Number.isFinite(bucket.max) ? formatScaleTickLabel(bucket.max, variableKey, scale, unitSystem, customUnits) : '';
        const rangeLabel = minStr && maxStr ? `${minStr}–${maxStr}` : minStr ? `≥ ${minStr}` : `< ${maxStr}`;
        setHover({
          ratio,
          primary: bucket.description ?? bucket.label,
          secondary: `${rangeLabel}${displayMeta.unit ? ` ${displayMeta.unit}` : ''}`,
        });
        return;
      }

      const [min, max] = scale.domain;
      const canonicalVal = min + ratio * (max - min);

      if (scale.kind === 'cyclic') {
        const deg = Math.round(((canonicalVal % 360) + 360) % 360);
        setHover({
          ratio,
          primary: `${degToCardinal(deg)}`,
          secondary: `${deg}°`,
        });
        return;
      }

      const formatted = formatScaleTickLabel(canonicalVal, variableKey, scale, unitSystem, customUnits);
      setHover({
        ratio,
        primary: `${formatted}${displayMeta.unit ? ` ${displayMeta.unit}` : ''}`,
      });
    },
    [customUnits, displayMeta.unit, scale, unitSystem, variableKey]
  );

  const unitLabel = displayMeta.unit;

  // Compact collapsed chip
  if (collapsed) {
    return (
      <button
        type='button'
        onClick={() => setCollapsed(false)}
        className='pointer-events-auto inline-flex h-7 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card/92 px-2.5 text-[11px] font-medium text-foreground shadow-sm backdrop-blur-md transition-colors hover:bg-accent'
        aria-label='Expand color legend'
      >
        <span
          aria-hidden='true'
          className='h-2 w-8 rounded-full'
          style={{
            background:
              scale.kind === 'bucket'
                ? `linear-gradient(to right, ${scale.buckets.map((b) => b.color).join(', ')})`
                : `linear-gradient(to right, ${scale.stops.map((s) => s.color).join(', ')})`,
          }}
        />
        <span>Legend</span>
        <ChevronUp className='size-3 text-muted-foreground' />
      </button>
    );
  }

  return (
    <div className='pointer-events-auto w-72 rounded-lg border border-border bg-card/92 px-3 py-2 text-card-foreground shadow-md backdrop-blur-md sm:w-80'>
      {/* Header row */}
      <div className='flex items-center justify-between gap-2 text-[11px]'>
        <div className='flex min-w-0 items-center gap-1.5'>
          {hover ? (
            <span className='truncate font-semibold text-foreground tabular-nums'>
              {hover.primary}
              {hover.secondary && <span className='ml-1 font-normal text-muted-foreground'>{hover.secondary}</span>}
            </span>
          ) : (
            <>
              <span className='truncate font-medium text-foreground'>{variableName}</span>
              {unitLabel && <span className='shrink-0 text-muted-foreground'>({unitLabel})</span>}
            </>
          )}
        </div>

        <div className='flex shrink-0 items-center gap-1.5'>
          {!hover && selectedFormatted ? (
            <span className='rounded bg-muted px-1.5 py-px text-[10px] font-semibold text-foreground tabular-nums'>{selectedFormatted}</span>
          ) : (
            <span className='rounded bg-muted/80 px-1.5 py-px text-[10px] font-medium text-muted-foreground'>{scale.source}</span>
          )}
          <button
            type='button'
            onClick={() => setCollapsed(true)}
            aria-label='Collapse color legend'
            title='Collapse legend'
            className='cursor-pointer rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground'
          >
            <ChevronDown className='size-3.5' />
          </button>
        </div>
      </div>

      {/* HiDPI Canvas Scale Bar */}
      <div ref={containerRef} className='mt-0.5 w-full'>
        <canvas
          ref={canvasRef}
          style={{ width: `${canvasWidth}px`, height: `${CANVAS_HEIGHT}px` }}
          className='block cursor-crosshair select-none'
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHover(null)}
          aria-label={`Color scale legend for ${variableName}`}
        />
      </div>

      {/* Labels row (exact unit-converted ticks or bucket category labels) */}
      {scale.kind === 'bucket' ? (
        <div
          className='mt-1 grid gap-0.5 text-center text-[9.5px] leading-tight text-muted-foreground tabular-nums'
          style={{ gridTemplateColumns: `repeat(${scale.buckets.length}, minmax(0, 1fr))` }}
        >
          {scale.buckets.map((bucket) => {
            const labelTop = Number.isFinite(bucket.max)
              ? formatScaleTickLabel(bucket.max, variableKey, scale, unitSystem, customUnits)
              : Number.isFinite(bucket.min)
                ? `${formatScaleTickLabel(bucket.min, variableKey, scale, unitSystem, customUnits)}+`
                : '';
            const isSelectedBucket =
              selectedValue !== null &&
              selectedValue !== undefined &&
              Number.isFinite(selectedValue) &&
              (() => {
                const cVal = normalizeValueToCanonical(selectedValue, rawUnit, scale.canonicalUnit);
                return cVal >= bucket.min && cVal < bucket.max;
              })();

            return (
              <div key={bucket.label} className={isSelectedBucket ? 'font-semibold text-foreground' : undefined}>
                <p className='truncate'>{bucket.label}</p>
                {labelTop && <p className='text-[9px] opacity-75'>{Number.isFinite(bucket.max) ? `≤${labelTop}` : labelTop}</p>}
              </div>
            );
          })}
        </div>
      ) : scale.kind === 'cyclic' ? (
        <div className='mt-1 flex items-center justify-between text-[10px] font-medium text-muted-foreground tabular-nums'>
          {scale.ticks.map((tick) => (
            <span key={tick.value}>{tick.label}</span>
          ))}
        </div>
      ) : (
        <div className='mt-1 flex items-center justify-between text-[10px] text-muted-foreground tabular-nums'>
          {scale.ticks.map((tick, idx) => (
            <span key={`${tick}-${idx}`}>{formatScaleTickLabel(tick, variableKey, scale, unitSystem, customUnits)}</span>
          ))}
        </div>
      )}
    </div>
  );
};
