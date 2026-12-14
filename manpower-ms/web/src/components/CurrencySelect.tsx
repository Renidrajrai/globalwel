import type { SelectHTMLAttributes } from 'react';
export function CurrencySelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const options = ['NPR','USD','EUR','MYR','AED','QAR','SAR'];
  if(typeof props.value==='string' && props.value && !options.includes(props.value)) options.push(props.value);
  return <select {...props}>{options.map(code=><option key={code}>{code}</option>)}</select>;
}
