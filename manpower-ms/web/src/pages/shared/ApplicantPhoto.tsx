import { useEffect, useState } from 'react';
import { previewFile, uploadFile } from '../../lib/api';

type Person = { id: number; firstName: string; lastName: string; documents?: { storedFileId: number }[] };

export function ApplicantPhoto({ person, small, reload }: { person: Person; small?: boolean; reload?: () => void }) {
  const id = person.documents?.[0]?.storedFileId;
  const [image, setImage] = useState<{ id: number; url: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    setImage(undefined);
    if (!id) return;
    let active = true;
    let url: string | undefined;
    previewFile(id).then(file => {
      if (!active) return URL.revokeObjectURL(file.url);
      url = file.url;
      setImage({ id, url });
    }).catch(() => { /* Initials remain visible when preview is unavailable. */ });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [id]);
  return <div className="flex shrink-0 flex-col items-center gap-1">
    <span aria-hidden="true" className={'grid place-items-center overflow-hidden rounded-full bg-soft-matcha font-semibold text-primary ' + (small ? 'size-10' : 'size-16')}>
      {image && image.id === id ? <img src={image.url} alt="" className="size-full object-cover" onError={() => setImage(undefined)} />
        : ((person.firstName?.[0] ?? '') + (person.lastName?.[0] ?? '')).toUpperCase()}
    </span>
    {reload && <label className="cursor-pointer rounded text-sm text-primary underline focus-within:ring-2">
      {busy ? 'Uploading...' : id ? 'Change photo' : 'Add photo'}
      <input className="sr-only" type="file" accept="image/png,image/jpeg" disabled={busy} onChange={async e => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        setBusy(true);
        setError('');
        try { await uploadFile(file, person.id); reload(); }
        catch { setError('Could not save photo. Try a JPEG or PNG.'); }
        finally { setBusy(false); }
      }} />
    </label>}
    {error && <span role="alert" className="max-w-36 text-sm text-danger">{error}</span>}
  </div>;
}
