export const workStates = { new: 'جديد', in_progress: 'قيد التنفيذ', executed: 'منفذ' } as const;
export type WorkState = keyof typeof workStates;
export const isWorkState = (state?: string): state is WorkState =>
    typeof state === 'string' && Object.prototype.hasOwnProperty.call(workStates, state);
export const workStateOf = (state?: string): WorkState =>
    isWorkState(state) ? state : state === 'complete' || state === 'delivered' ? 'executed' : 'new';
