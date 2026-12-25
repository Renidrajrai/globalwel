import { useState, type JSX } from 'react';
import { Button } from '../../components/Button';
import { ApiFormDialog } from '../shared/ApiFormDialog';

export function ChargeStatusDialog({ charge, onSaved }: { charge: any; onSaved: () => void }): JSX.Element {
  const [open, setOpen] = useState(false);
  return <><Button size="sm" variant="ghost" onClick={() => setOpen(true)}>Change</Button><ApiFormDialog open={open} form={{ title: `Applicant pays back · ${charge.description}`, path: `/finance/additional-charges/${charge.id}`, method: 'PATCH', fields: [{ name: 'status', label: 'Status', type: 'select', required: true, options: [{ value: 'PENDING', label: 'Waiting for approval' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Do not charge the applicant' }] }] }} initial={{ status: charge.status }} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); onSaved(); }} /></>;
}

export function InstallmentTriggerDialog({ installment, onSaved }: { installment: any; onSaved: () => void }): JSX.Element {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>Trigger</Button>
      <ApiFormDialog
        open={open}
        form={{
          title: `Trigger installment · ${installment.milestoneNameSnapshot}`,
          path: `/finance/installments/${installment.id}/trigger`,
          fields: [
            { name: 'dueDate', label: 'Due date', type: 'date' },
            { name: 'note', label: 'Note' },
          ],
        }}
        onClose={() => setOpen(false)}
        onSaved={() => { setOpen(false); onSaved(); }}
      />
    </>
  );
}
