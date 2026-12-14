import { FormBackdrop } from '../../components/FormBackdrop';
import { type JSX, type ReactNode } from 'react';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/ui';

export const controlClass = 'body-3 w-full rounded-lg border border-line bg-bg px-3 py-2 placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg';

export function AccessDenied(): JSX.Element {
  return <EmptyState title="You do not have access to this page." hint="Ask an administrator if you need access." />;
}

export function Tabs({ tabs, value, onChange }: { tabs: { key: string; label: string }[]; value: string; onChange: (key: string) => void }): JSX.Element {
  return (
    <div className="overflow-x-auto">
    <div role="tablist" aria-label="Sections" className="flex w-max min-w-full flex-nowrap gap-2 border-b border-line pb-2">
      {tabs.map((tab) => (
        <Button
          key={tab.key}
          type="button"
          role="tab"
          size="sm"
          variant={value === tab.key ? 'primary' : 'ghost'}
          aria-selected={value === tab.key}
          onClick={() => onChange(tab.key)}
        >
          {tab.label}
        </Button>
      ))}
    </div></div>
  );
}

export function TabPanel({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return <div role="tabpanel" aria-label={label} className="mt-4">{children}</div>;
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }): JSX.Element {
  return (
    <FormBackdrop
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
      onClose={onClose}
    >
      <div role="dialog" aria-modal="true" aria-label={title} className="rise w-full max-w-lg rounded-2xl border border-line bg-bg p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 className="heading-6">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1 text-muted transition-colors duration-300 ease-weighted hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg">×</button>
        </div>
        {children}
      </div>
    </FormBackdrop>
  );
}

export function DataTable({ headers, minWidth, children }: { headers: string[]; minWidth?: string; children: ReactNode }): JSX.Element {
  return (
    <div className="w-full overflow-x-auto rounded-2xl border border-line">
    <table className={`data-table ${minWidth ?? 'min-w-[36rem]'}`}>
      <thead>
        <tr>{headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr>
      </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
