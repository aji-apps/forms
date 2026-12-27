// Saved-account sessions: one Supabase client per account slot.
import { createClient, type Session } from '@supabase/supabase-js';
import { PROJECT_URL, PUBLISHABLE_KEY } from './supabase';

export const rootSlot = 'default';
export type SavedAccount = { slot: string; id: string; email: string };

const authTokenKey = 'sb-lmmbnnwjzhwlvosodijb-auth-token';
const choiceKey = 'aji-forms:account-choice:v1';
const accountsKey = 'aji-forms:accounts:v1';

const validSlot = (x: string) => typeof x === 'string' && (x === rootSlot || /^[a-f0-9-]{36}$/.test(x));

const readSlot = () => {
    try { const stored = sessionStorage.getItem(choiceKey) || localStorage.getItem(choiceKey); if (validSlot(stored!)) return stored!; } catch { /* ignore */ }
    return rootSlot;
};
const writeSlot = (slot: string) => {
    if (!validSlot(slot)) throw Error('invalid_account_slot');
    sessionStorage.setItem(choiceKey, slot);
    try { localStorage.setItem(choiceKey, slot); } catch { /* ignore */ }
};
const initial = readSlot();
if (typeof window !== 'undefined' && !isRecoveryUrl()) { try { sessionStorage.setItem(choiceKey, initial); } catch { /* ignore */ } }

function isRecoveryUrl() {
    try {
        const url = new URL(window.location.href);
        const params = new URLSearchParams(url.hash.slice(1));
        return url.searchParams.get('recovery') === '1' || params.get('type') === 'recovery';
    } catch { return false; }
}

export function readSavedAccounts(): SavedAccount[] {
    const rows: SavedAccount[] = [];
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (!key || !key.startsWith(accountsKey)) continue;
            const slot = key.slice(accountsKey.length);
            if (!validSlot(slot)) continue;
            try {
                const record = JSON.parse(localStorage.getItem(key) || 'null');
                if (record && record.slot === slot && typeof record.id === 'string' && typeof record.email === 'string' && record.email.length <= 254) rows.push(record);
            } catch { /* ignore */ }
        }
    } catch { return []; }
    return rows.sort((a, b) => a.email.localeCompare(b.email));
}

export const initialSlot = () => initial;
export const selectedSlot = () => readSlot();

export function activateSlot(slot: string) { writeSlot(slot); }

export function rememberSlot(slot: string, session: Session) {
    if (!session.user.email) throw Error('account_email_missing');
    if (!validSlot(slot)) return;
    const record = { slot, id: session.user.id, email: session.user.email };
    const key = accountsKey + slot;
    const text = JSON.stringify(record);
    if (localStorage.getItem(key) !== text) localStorage.setItem(key, text);
}

export function forgetSlot(slot: string) { try { localStorage.removeItem(accountsKey + slot); } catch { /* ignore */ } }

type ClientMode = 'active' | 'candidate' | 'recovery';
function makeClient(slot: string, mode: ClientMode = 'candidate') {
    const recovery = mode === 'recovery';
    return createClient(PROJECT_URL, PUBLISHABLE_KEY, {
        global: { headers: { 'X-Client-Info': 'aji-forms-admin-copy/1' } },
        auth: {
            storageKey: recovery ? authTokenKey + '-recovery' : slot === rootSlot ? authTokenKey : authTokenKey + '-aji-' + slot,
            detectSessionInUrl: mode !== 'candidate',
            autoRefreshToken: mode !== 'candidate',
            ...(recovery && typeof window !== 'undefined' ? { storage: window.sessionStorage } : {}),
        },
    });
}

export const sb = makeClient(initial, isRecoveryUrl() ? 'recovery' : 'active');

const clients = new Map<string, ReturnType<typeof makeClient>>();
export function clientForSlot(slot: string) {
    if (!validSlot(slot)) throw Error('invalid_account_slot');
    let client = clients.get(slot);
    if (!client) { client = makeClient(slot); clients.set(slot, client); }
    return client;
}
export type AccountClient = ReturnType<typeof clientForSlot>;

export function createRecoveryClient() { return makeClient(rootSlot, 'recovery'); }

export async function validateSelectedSession(client: AccountClient, session: Session, expected = session.user.id) {
    if (session.user.id !== expected) return false;
    const { data, error } = await client.auth.getUser(session.access_token);
    return !error && data.user?.id === expected && (!session.user.email || data.user.email === session.user.email);
}
