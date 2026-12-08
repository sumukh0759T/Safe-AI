import { Component, useEffect, useRef, useId } from 'react';
import type { ReactNode, ErrorInfo } from 'react';
import { X, ArrowUpRight } from 'lucide-react';
import type { Reading } from '../domain';
export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return (
    <span className={`badge ${tone}`}>
      <span className="status-dot" />
      {children}
    </span>
  );
}
export function Card({
  title,
  subtitle,
  children,
  action,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <header className="card-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
export function Stat({
  label,
  value,
  unit,
  detail,
  tone = '',
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  detail?: string;
  tone?: string;
}) {
  return (
    <div className={`stat ${tone}`}>
      <span className="eyebrow">{label}</span>
      <div className="stat-value">
        {value}
        <small>{unit}</small>
      </div>
      {detail && <p>{detail}</p>}
    </div>
  );
}
export const formatReading = (r: Reading) =>
  r.value === null ? '—' : r.value.toFixed(r.unit === 'bpm' || r.unit === 'mm' ? 0 : 1);
export function Measure({ label, reading }: { label: string; reading: Reading }) {
  return (
    <Stat
      label={label}
      value={formatReading(reading)}
      unit={reading.unit}
      detail={
        reading.quality === 'valid' ? 'Simulated measurement' : `${reading.quality} · not confirmed`
      }
    />
  );
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
export function Chart({
  values,
  label,
  color = 'var(--accent)',
  max = 100,
}: {
  values: (number | null)[];
  label: string;
  color?: string;
  max?: number;
}) {
  let path = '';
  let connected = false;
  const samples = values.flatMap((v, i) => {
    if (v === null || !Number.isFinite(v)) {
      connected = false;
      return [];
    }
    const x = (i * 600) / Math.max(values.length - 1, 1),
      y = 110 - (Math.min(max, Math.max(0, v)) / max) * 90;
    path += `${connected ? 'L' : 'M'}${x},${y} `;
    connected = true;
    return [{ x, y }];
  });
  return (
    <div className="chart">
      <svg
        viewBox="0 0 600 120"
        role="img"
        aria-label={`${label}${!samples.length ? ' · no valid samples' : ''}`}
        preserveAspectRatio="none"
      >
        <path
          d="M0 20H600 M0 65H600 M0 110H600"
          stroke="var(--border)"
          strokeDasharray="4 5"
          fill="none"
        />
        <path
          d={path}
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
        {samples.length === 1 && <circle cx={samples[0].x} cy={samples[0].y} r="3" fill={color} />}
      </svg>
      {!samples.length && <small>No valid samples in this window</small>}
      <div className="chart-caption">
        <span>Earlier</span>
        <span>{label}</span>
        <span>Now</span>
      </div>
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement as HTMLElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      trigger?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <header className="card-head">
        <h2 id={titleId}>{title}</h2>
        <button className="icon-button" aria-label="Close dialog" onClick={onClose}>
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </header>
  );
}
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="text-link" href={href}>
      {children}
      <ArrowUpRight size={15} />
    </a>
  );
}
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Frontend rendering failed', error.message, info.componentStack);
  }
  render() {
    return this.state.error ? (
      <main className="login">
        <h1>This view could not load</h1>
        <p>Your simulated changes are held only for this session.</p>
        <button onClick={() => window.location.reload()}>Reload application</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
export function download(name: string, data: unknown) {
  const blob = new Blob(
    [JSON.stringify({ simulation: true, exportedAt: new Date().toISOString(), data }, null, 2)],
    { type: 'application/json' },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
