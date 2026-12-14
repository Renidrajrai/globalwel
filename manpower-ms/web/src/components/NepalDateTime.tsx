import { dateInputValue } from '../lib/dates';
export function NepalDateTime({value,onChange,required}: {value:string;onChange:(instant:string)=>void;required?:boolean}) {
  const date = value ? new Date(value) : null;
  const time = date && Number.isFinite(date.getTime()) ? dateInputValue(date)+'T'+new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kathmandu',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date) : '';
  return <span className="flex flex-wrap items-center gap-2"><input className="rounded-lg border border-line p-2" type="datetime-local" required={required} value={time} onChange={e=>onChange(e.target.value ? new Date(e.target.value+'+05:45').toISOString() : '')}/><button type="button" className="text-primary underline" onClick={()=>onChange(new Date().toISOString())}>Now</button></span>;
}