import { useEffect, useState, type JSX, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ApiError } from '../lib/api';
import { postJson, useOne, useResource } from '../lib/useApi';
import { Button } from './Button';
import { Field } from './Field';
import { EmptyState, ErrorState, FormDialog, PageHeader, ReasonDialog, SkeletonRows } from './ui';
import type { FormDef } from './ui';

export type Col<T> = { header: string; cell: (row: T) => ReactNode; perm?: string[]; mobile?: boolean; className?: string };
export type FilterDef = { key: string; label: string; type?: 'search' | 'select' | 'date'; options?: { value: string; label: string }[] };
export type RowAction<T> = {
  label: string | ((row: T) => string);
  kind?: 'navigate' | 'post';
  path?: (row: T) => string;
  to?: (row: T) => string;
  method?: 'POST' | 'PATCH';
  body?: (row: T) => Record<string, unknown>;
  perm?: string[];
  when?: (row: T) => boolean;
  confirmTitle?: string;
  reason?: boolean;
  form?: FormDef | ((row: T) => FormDef);
  initial?: (row: T) => Record<string, unknown>;
};
export type ListCfg<T> = {
  title: string;
  hint?: string;
  resource: string;
  columns: Col<T>[];
  filters?: FilterDef[];
  fixed?: Record<string, string>;
  primary?: { label: string; perm?: string[]; form?: FormDef; to?: string; initial?: Record<string, any> };
  rowTo?: (row: T) => string;
  rowActions?: RowAction<T>[];
  empty: { title: string; hint?: string };
  embedded?: boolean;
  pageSize?: number;
  searchPlaceholder?: string;
  wideSearch?: boolean;
  /** A taller, larger search box for lists people search first (scoped per list). */
  largeSearch?: boolean;
  responsive?: boolean;
  actionMenu?: boolean;
  preserveQuery?: boolean;
  refreshKey?: number;
  extraActions?: ReactNode;
};

const controlClass =
  'body-3 w-full rounded-lg border border-line bg-bg px-3 py-2 placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg';

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Could not reach the server. Check your connection and try again.';
}

export function ListPage<T extends { id: string }>({ cfg }: { cfg: ListCfg<T> }): JSX.Element {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { can } = useAuth();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState(() => cfg.preserveQuery ? searchParams.get('q') ?? '' : '');
  const [filters, setFilters] = useState<Record<string, string>>(() => Object.fromEntries((cfg.filters ?? []).map((filter) => [filter.key, cfg.preserveQuery ? searchParams.get(filter.key) ?? '' : ''])));
  const [formOpen, setFormOpen] = useState(false);
  const [reasonTarget, setReasonTarget] = useState<{ action: RowAction<T>; row: T } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [formTarget, setFormTarget] = useState<{ action: RowAction<T>; row: T } | null>(null);

  const params: Record<string, string | number | boolean | undefined> = { ...cfg.fixed, ...filters };
  if (q.trim()) params.q = q.trim();
  const pageSize = cfg.pageSize ?? 20;
  const { data, total, loading, error, reload } = useResource<T>(cfg.resource, params, page, pageSize, cfg.refreshKey);
  const columns = cfg.columns.filter((col) => !col.perm || can(...col.perm));
  const actions = (cfg.rowActions ?? []).filter((action) => !action.perm || can(...action.perm));
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const primary = cfg.primary && (!cfg.primary.perm || can(...cfg.primary.perm)) ? cfg.primary : null;
  const rowTo = cfg.rowTo;
  const actionLabel = (action: RowAction<T>, row: T) => typeof action.label === 'function' ? action.label(row) : action.label;
  useEffect(() => {
    if (!cfg.preserveQuery) return;
    const next = new URLSearchParams();
    if (q.trim()) next.set('q', q.trim());
    Object.entries(filters).forEach(([key, value]) => { if (value) next.set(key, value); });
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
  }, [cfg.preserveQuery, q, filters]);
  const listQuery = new URLSearchParams({ ...(q.trim() ? { q: q.trim() } : {}), ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) }).toString();
  const detailPath = (row: T) => `${rowTo?.(row) ?? ''}${cfg.preserveQuery && listQuery ? `?${listQuery}` : ''}`;

  async function runAction(action: RowAction<T>, row: T, reason?: string) {
    setActionError(null);
    if (action.kind === 'navigate') {
      if (action.to) navigate(action.to(row));
      return;
    }
    if (action.form) {
      setFormTarget({ action, row });
      return;
    }
    if (action.reason && reason === undefined) {
      setReasonTarget({ action, row });
      return;
    }
    if (action.confirmTitle && !window.confirm(action.confirmTitle)) return;
    const body = action.body?.(row) ?? {};
    try {
      await postJson(action.path?.(row) ?? '', reason === undefined ? body : { ...body, reason }, action.method ?? 'POST');
      reload();
    } catch (err) {
      setActionError(errorText(err));
    }
  }

  return (
    <div className="min-w-0">
      {!cfg.embedded && (
        <PageHeader
          title={cfg.title}
          hint={cfg.hint}
          actions={
            (primary || cfg.extraActions) && <div className="flex flex-wrap items-center gap-2">{cfg.extraActions}{primary && (
              <Button
                onClick={() => {
                  if (primary.form) setFormOpen(true);
                  else if (primary.to) navigate(primary.to);
                }}
              >
                {primary.label}
              </Button>
            )}</div>
          }
        />
      )}
      {actionError && (
        <p role="alert" className="body-6 mt-2 text-danger">
          {actionError}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div className={cfg.largeSearch ? 'w-full sm:flex-1 sm:min-w-[28rem] lg:max-w-3xl' : cfg.wideSearch ? 'w-full sm:flex-1 sm:min-w-[24rem]' : 'w-full sm:w-56'}>
          <Field
            id="list-q"
            label="Search"
            type="search"
            className={cfg.largeSearch ? 'min-h-12 py-3 text-lg!' : ''}
            placeholder={cfg.searchPlaceholder ?? 'Search'}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        {cfg.filters?.map((filter) => (
          <div key={filter.key} className="w-full sm:w-48">
            {filter.type === 'select' ? (
              <>
                <label htmlFor={'filter-' + filter.key} className="title-4">
                  {filter.label}
                </label>
                <select
                  id={'filter-' + filter.key}
                  value={filters[filter.key] ?? ''}
                  onChange={(e) => {
                    setFilters((f) => ({ ...f, [filter.key]: e.target.value }));
                    setPage(1);
                  }}
                  className={controlClass}
                >
                  <option value="">All</option>
                  {filter.options?.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <Field
                id={'filter-' + filter.key}
                label={filter.label}
                type={filter.type === 'date' ? 'date' : 'text'}
                value={filters[filter.key] ?? ''}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, [filter.key]: e.target.value }));
                  setPage(1);
                }}
              />
            )}
          </div>
        ))}
        {(q || Object.values(filters).some(Boolean)) && <Button variant="ghost" size="sm" onClick={() => { setQ(''); setFilters({}); setPage(1); }}>Clear filters</Button>}
        {cfg.embedded && primary?.form && <div className="ml-auto"><Button onClick={() => setFormOpen(true)}>{primary.label}</Button></div>}
      </div>

      <div className="mt-4">
        {loading ? (
          <SkeletonRows rows={pageSize > 10 ? 10 : pageSize} />
        ) : error && data.length === 0 ? (
          <ErrorState message={error} retry={reload} />
        ) : data.length === 0 ? (
          <EmptyState title={cfg.empty.title} hint={cfg.empty.hint} />
        ) : (
          <>{error && <p role="alert" className="body-6 mb-2 text-danger">{error}</p>}
          <div className="overflow-hidden rounded-2xl border border-line">
            <div className="w-full overflow-x-auto">
              {cfg.responsive && <div className="divide-y divide-line sm:hidden">{data.map((row) => <article key={row.id} className="p-4" tabIndex={rowTo ? 0 : undefined} onClick={rowTo ? () => navigate(detailPath(row)) : undefined} onKeyDown={rowTo ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(detailPath(row)); } } : undefined}><div className="space-y-3">{columns.filter((col) => col.mobile !== false).map((col, index) => <div key={col.header} className={index === 0 ? 'text-base font-medium' : 'flex justify-between gap-4'}><span className={index === 0 ? 'sr-only' : 'caption-5 text-muted'}>{col.header}</span><div className={index === 0 ? '' : 'text-right'}>{col.cell(row)}</div></div>)}{actions.length > 0 && <details className="pt-1" onClick={(e) => e.stopPropagation()}><summary className="button-sm w-fit cursor-pointer rounded-lg border border-line bg-bg px-4 py-2.5 text-fg hover:bg-soft-matcha focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Actions</summary><div className="mt-2 grid justify-items-end gap-1">{actions.filter((action) => !action.when || action.when(row)).map((action) => <Button key={actionLabel(action, row)} variant="secondary" size="sm" className="w-full justify-end text-right" onClick={() => void runAction(action, row)}>{actionLabel(action, row)}</Button>)}</div></details>}</div></article>)}</div>}
              <table className={`data-table ${cfg.responsive ? 'hidden table-fixed sm:table' : 'min-w-[36rem]'}`}>
                <thead>
                  <tr>
                    {columns.map((col) => (
                      <th key={col.header} scope="col" className={col.className ?? ''}>
                        {col.header}
                      </th>
                    ))}
                    {actions.length > 0 && <th scope="col">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {data.map((row) => (
                    <tr
                      key={row.id}
                      tabIndex={rowTo ? 0 : undefined}
                      onClick={rowTo ? () => navigate(detailPath(row)) : undefined}
                      onKeyDown={
                        rowTo
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                navigate(detailPath(row));
                              }
                            }
                          : undefined
                      }
                      className={[
                        'border-t border-line',
                        rowTo ? 'cursor-pointer focus-visible:outline-2 focus-visible:outline-fg' : '',
                      ].join(' ')}
                    >
                      {columns.map((col) => (
                        <td key={col.header} className={`body-6 break-words p-3 align-top ${col.className ?? ''}`}>
                          {col.cell(row)}
                        </td>
                      ))}
                      {actions.length > 0 && (
                        <td className="p-3 text-right align-top">
                          {cfg.actionMenu ? <details className="relative inline-block text-left" onClick={(e) => e.stopPropagation()}><summary className="button-sm cursor-pointer rounded-lg border border-line bg-bg px-4 py-2.5 text-fg hover:bg-soft-matcha focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Actions</summary><div className="absolute right-0 z-10 mt-1 grid min-w-48 gap-1 rounded-lg border border-line bg-bg p-2 shadow-lg">{actions.filter((action) => !action.when || action.when(row)).map((action) => <Button key={actionLabel(action, row)} variant="ghost" size="sm" className="w-full justify-end px-3 py-2 text-right" onClick={(e) => { e.stopPropagation(); void runAction(action, row); }}>{actionLabel(action, row)}</Button>)}</div></details> : <div className="flex flex-wrap justify-end gap-2">{actions.filter((action) => !action.when || action.when(row)).map((action) => <Button key={actionLabel(action, row)} variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); void runAction(action, row); }}>{actionLabel(action, row)}</Button>)}</div>}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div></>
        )}
      </div>

      {total > 0 && !loading && (
        <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            Previous
          </Button>
          <span className="caption-5 text-muted">
            Page {page} of {pageCount} · {total} total
          </span>
          <Button variant="secondary" size="sm" disabled={page >= pageCount} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </nav>
      )}

      {primary?.form && (
        <FormDialog open={formOpen} form={primary.form} initial={primary.initial} onClose={() => setFormOpen(false)} onSaved={reload} />
      )}
      <ReasonDialog
        open={!!reasonTarget}
        title={reasonTarget && actionLabel(reasonTarget.action, reasonTarget.row) || 'Confirm'}
        onClose={() => setReasonTarget(null)}
        onSubmit={async (reason) => {
          if (!reasonTarget) return;
          await runAction(reasonTarget.action, reasonTarget.row, reason);
        }}
      />
      {formTarget && <FormDialog
        open={true}
        form={typeof formTarget.action.form === 'function' ? formTarget.action.form(formTarget.row) : formTarget.action.form!}
        initial={formTarget.action.initial?.(formTarget.row)}
        onClose={() => setFormTarget(null)}
        onSaved={() => { setFormTarget(null); reload(); }}
      />}
    </div>
  );
}

export type DetailField = { label: string; value: (row: any) => ReactNode; perm?: string[] };
export type DetailTab = { key: string; label: string; render: (row: any) => ReactNode; perm?: string[] };
export type DetailCfg = {
  resource: string;
  title: (row: any) => string;
  hint?: (row: any) => string;
  fields: DetailField[];
  primary?: { label: string; perm?: string[]; to?: (row: any) => string; form?: FormDef };
  tabs: DetailTab[];
  backLink?: { to: string; label: string };
};

export function DetailPage({ cfg }: { cfg: DetailCfg }): JSX.Element {
  const { id: routeId, companyId } = useParams();
  const id = routeId ?? companyId;
  const navigate = useNavigate();
  const { can } = useAuth();
  const { data, loading, error, reload } = useOne<any>(cfg.resource, id);
  const [tab, setTab] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  const fields = cfg.fields.filter((field) => !field.perm || can(...field.perm));
  const tabs = cfg.tabs.filter((item) => !item.perm || can(...item.perm));
  const active = tabs.find((item) => item.key === tab) ?? tabs[0];
  const primary = cfg.primary && (!cfg.primary.perm || can(...cfg.primary.perm)) ? cfg.primary : null;

  return (
    <div className="min-w-0">
      {cfg.backLink && <Link className="caption-4 mb-3 inline-flex text-muted hover:text-fg" to={cfg.backLink.to}>← {cfg.backLink.label}</Link>}
      <PageHeader
        title={data ? cfg.title(data) : 'Details'}
        hint={data ? cfg.hint?.(data) : undefined}
        actions={
          primary && data ? (
            <Button
              onClick={() => {
                if (primary.form) setFormOpen(true);
                else if (primary.to) navigate(primary.to(data));
              }}
            >
              {primary.label}
            </Button>
          ) : undefined
        }
      />
      {loading ? (
        <SkeletonRows />
      ) : error ? (
        <ErrorState message={error} retry={reload} />
      ) : !data ? (
        <EmptyState title="Nothing to show" hint="This record could not be found." />
      ) : (
        <>
          <dl className="mt-2 grid gap-4 sm:grid-cols-2">
            {fields.map((field) => (
              <div key={field.label} className="border-b border-line pb-3">
                <dt className="caption-5 text-muted">{field.label}</dt>
                <dd className="body-5 mt-1">{field.value(data)}</dd>
              </div>
            ))}
          </dl>
          {active && (
            <section className="mt-8" aria-label={active.label}>
              <div role="tablist" aria-label="Details sections" className="flex flex-wrap gap-2 border-b border-line pb-2">
                {tabs.map((item) => (
                  <Button
                    key={item.key}
                    type="button"
                    role="tab"
                    size="sm"
                    variant={active.key === item.key ? 'primary' : 'ghost'}
                    aria-selected={active.key === item.key}
                    onClick={() => setTab(item.key)}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
              <div role="tabpanel" className="mt-4">
                {active.render(data)}
              </div>
            </section>
          )}
        </>
      )}
      {primary?.form && (
        <FormDialog
          open={formOpen}
          form={primary.form}
          initial={data}
          onClose={() => setFormOpen(false)}
          onSaved={reload}
        />
      )}
    </div>
  );
}

export type BoardMove<T> = { label: string; status: string; path: (row: T) => string; perm?: string[]; when?: (row: T) => boolean };
export type BoardCfg<T> = {
  title: string;
  hint?: string;
  resource: string;
  statusField: string;
  columns: { status: string; label: string; perm?: string[] }[];
  card: (row: T) => { title: string; meta?: string; tags?: string[] };
  to?: (row: T) => string;
  moves?: BoardMove<T>[];
  primary?: { label: string; perm?: string[]; form?: FormDef; to?: string };
  empty: { title: string; hint?: string };
};

export function BoardPage<T extends { id: string }>({ cfg }: { cfg: BoardCfg<T> }): JSX.Element {
  const navigate = useNavigate();
  const { can } = useAuth();
  const pageSize = 200;
  const { data, loading, error, reload } = useResource<T>(cfg.resource, undefined, 1, pageSize);
  const [formOpen, setFormOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState<{ move: BoardMove<T>; row: T } | null>(null);
  const columns = cfg.columns.filter((col) => !col.perm || can(...col.perm));
  const moves = (cfg.moves ?? []).filter((move) => !move.perm || can(...move.perm));
  const primary = cfg.primary && (!cfg.primary.perm || can(...cfg.primary.perm)) ? cfg.primary : null;
  const to = cfg.to;

  return (
    <div className="min-w-0">
      <PageHeader
        title={cfg.title}
        hint={cfg.hint}
        actions={
          primary && (
            <Button onClick={() => { if (primary.form) setFormOpen(true); else if (primary.to) navigate(primary.to); }}>
              {primary.label}
            </Button>
          )
        }
      />
      {loading ? (
        <SkeletonRows rows={8} />
      ) : error ? (
        <ErrorState message={error} retry={reload} />
      ) : data.length === 0 ? (
        <EmptyState title={cfg.empty.title} hint={cfg.empty.hint} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {columns.map((col) => {
            const rows = data.filter((row) => String((row as unknown as Record<string, unknown>)[cfg.statusField] ?? '') === col.status);
            return (
              <section key={col.status} aria-label={col.label} className="min-w-0">
                <h2 className="title-3 mb-3">
                  {col.label} <span className="caption-5 text-muted">({rows.length})</span>
                </h2>
                <div className="flex flex-col gap-3">
                  {rows.length === 0 ? (
                    <p className="body-6 text-muted">None</p>
                  ) : (
                    rows.map((row) => {
                      const card = cfg.card(row);
                      return (
                        <article
                          key={row.id}
                          tabIndex={to ? 0 : undefined}
                          onClick={to ? () => navigate(to(row)) : undefined}
                          onKeyDown={
                            to
                              ? (e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    navigate(to(row));
                                  }
                                }
                              : undefined
                          }
                          className={[
                            'rounded-2xl border border-line p-4',
                            to ? 'cursor-pointer hover:bg-surface focus-visible:outline-2 focus-visible:outline-fg' : '',
                          ].join(' ')}
                        >
                          <p className="title-4">{card.title}</p>
                          {card.meta && <p className="body-6 mt-1 text-muted">{card.meta}</p>}
                          {card.tags && card.tags.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1">
                              {card.tags.map((tag) => (
                                <span key={tag} className="caption-5 w-fit rounded-md bg-surface px-2 py-0.5 text-muted">
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                          {moves.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1">
                              {moves.filter((move) => !move.when || move.when(row)).map((move) => (
                                <Button
                                  key={move.label}
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setMoveTarget({ move, row });
                                  }}
                                >
                                  {move.label}
                                </Button>
                              ))}
                            </div>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
      {primary?.form && (
        <FormDialog open={formOpen} form={primary.form} onClose={() => setFormOpen(false)} onSaved={reload} />
      )}
      <ReasonDialog
        open={!!moveTarget}
        title={moveTarget?.move.label ?? 'Move'}
        submitLabel="Move"
        onClose={() => setMoveTarget(null)}
        onSubmit={async (reason) => {
          if (!moveTarget) return;
          await postJson(moveTarget.move.path(moveTarget.row), { status: moveTarget.move.status, reason }, 'POST');
          reload();
        }}
      />
    </div>
  );
}
