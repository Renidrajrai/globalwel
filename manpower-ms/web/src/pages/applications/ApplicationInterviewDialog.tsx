import { useState, type JSX } from 'react';
import { Button } from '../../components/Button';
import { ApiFormDialog } from '../shared/ApiFormDialog';

export function InterviewUpdateDialog({ interview, onSaved }: { interview: any; onSaved: () => void }): JSX.Element {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>Update</Button>
      <ApiFormDialog
        open={open}
        form={{
          title: `Update interview · ${interview.roundType}`,
          path: `/intake/interviews/${interview.id}`,
          method: 'PATCH',
          fields: [
            { name: 'completedAt', label: 'Completed at', type: 'datetime' },
            { name: 'result', label: 'Result' },
            { name: 'notes', label: 'Notes', type: 'textarea' },
          ],
        }}
        initial={{ completedAt: interview.completedAt ?? '', result: interview.result, notes: interview.notes }}
        onClose={() => setOpen(false)}
        onSaved={() => { setOpen(false); onSaved(); }}
      />
    </>
  );
}
