import { createClient } from '@supabase/supabase-js';
export const sb = createClient('https://lmmbnnwjzhwlvosodijb.supabase.co', 'sb_publishable_HS-IYq_6C0QQmUho30E3vA_WPIs88V5');
export type Order = { id: string; number: string; forms: { list: number[]; edits: Record<string, Record<string, string>> }; updated_at: string };
export type AttFile = { name: string; path: string; img: boolean; url?: string };
export const BUCKET = 'attachments';
