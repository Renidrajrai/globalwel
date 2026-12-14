

export const centsOf = (value: string | number | null | undefined) => Math.round(Number(value || 0) * 100);
