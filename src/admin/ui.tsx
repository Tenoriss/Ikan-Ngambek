import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiRequestError } from '../api/client';

export const errorText = (e: unknown): string => (e instanceof ApiRequestError ? e.message : 'Terjadi kesalahan');

/** Memuat data dari API. `reload` dipanggil setelah setiap aksi yang mengubah data. */
export function useLoad<T>(loader: () => Promise<T>): { data: T | null; error: string | null; loading: boolean; reload: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loader()
      .then((d) => {
        if (!cancelled) {
          setData(d);
          setError(null);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorText(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // loader sengaja tidak masuk dependensi; reload dikendalikan oleh `tick`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);
  return { data, error, loading, reload: useCallback(() => setTick((t) => t + 1), []) };
}

export interface Notifier {
  notify: (message: string, kind?: 'ok' | 'error') => void;
}
export const NotifyContext = createContext<Notifier>({ notify: () => undefined });
export const useNotify = () => useContext(NotifyContext);

/** Menjalankan aksi, menampilkan hasil, dan memanggil `after` (biasanya reload) jika berhasil. */
export function useAction() {
  const { notify } = useNotify();
  return useCallback(
    async (label: string, fn: () => Promise<unknown>, after?: () => void) => {
      try {
        await fn();
        notify(`${label}: berhasil`, 'ok');
        after?.();
      } catch (e) {
        notify(`${label}: ${errorText(e)}`, 'error');
      }
    },
    [notify],
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Card({ title, actions, children, className = '' }: { title?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="card-head">
          {title && <h2>{title}</h2>}
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="stat-card">
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  );
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'ok' | 'warn' | 'danger' | 'info'; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function Loading({ error, loading }: { error: string | null; loading: boolean }) {
  if (error) return <p className="admin-error" role="alert">{error}</p>;
  if (loading) return <p className="admin-muted">Memuat data…</p>;
  return null;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="admin-muted empty">{children}</p>;
}

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Pager({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="pager">
      <button type="button" className="btn btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>‹ Sebelumnya</button>
      <span>Halaman {page} / {pages} · {total} data</span>
      <button type="button" className="btn btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>Berikutnya ›</button>
    </div>
  );
}

export const fmtDate = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB' : '—');
