import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from './Button';
export function FormBackdrop({children,className,onClose,busy}: {children:ReactNode;className:string;onClose:()=>void;busy?:boolean}) {
  const dirty=useRef(false);
  const root=useRef<HTMLDivElement>(null);
  const [asking,setAsking]=useState(false);
  function close(){if(!busy){if(dirty.current)setAsking(true);else onClose();}}
  useEffect(()=>{
    function key(e:KeyboardEvent){
      const boxes=document.querySelectorAll('[data-form-backdrop]');
      if(e.key==='Escape' && boxes[boxes.length-1]===root.current){if(asking)setAsking(false);else close();}
    }
    document.addEventListener('keydown',key);
    return ()=>document.removeEventListener('keydown',key);
  });
  return <div ref={root} data-form-backdrop className={className} onChangeCapture={()=>{dirty.current=true}} onMouseDown={e=>{if(e.target===e.currentTarget)close()}}>
    {children}
    {asking && <div className="absolute inset-0 grid place-items-center bg-black/40"><section role="alertdialog" aria-label="Close and lose what you typed?" className="rounded-xl bg-bg p-5"><p>Close and lose what you typed?</p><div className="mt-4 flex gap-2"><Button type="button" autoFocus onClick={()=>setAsking(false)}>Keep editing</Button><Button type="button" variant="secondary" onClick={onClose}>Close form</Button></div></section></div>}
  </div>;
}
