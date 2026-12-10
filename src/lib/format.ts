export const fmtDateTime = (iso: string) => new Date(iso).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' });
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { dateStyle: 'medium' });
export const fmtNum = (n: number) => n.toLocaleString('es-AR');
