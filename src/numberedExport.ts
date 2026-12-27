import type { Order } from './supabase';
import type { AccountClient } from './accountSlots';
export type ArchiveObject = { id: string; name: string; updated_at?: string; metadata?: {size?: number} };
type Success = 'staging' | 'queued' | 'sending' | 'archived' | 'failed';
const accepted = new Set<Success>(['queued', 'sending', 'archived']);
const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object'
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([k,v]) => [k,canonical(v)])) : value;
const hash = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))), b=>b.toString(16).padStart(2,'0')).join('');
export const archiveStateText: Record<Success | 'unconfirmed' | 'tooLarge', string> = {
    staging: 'لم يكتمل رفع آخر نسخة إلى الأرشيف. أعد التصدير للمحاولة مرة أخرى.',
    queued: 'آخر نسخة مصدّرة في انتظار الحفظ على Google Drive.',
    sending: 'جارٍ حفظ آخر نسخة مصدّرة على Google Drive.',
    archived: 'آخر نسخة مصدّرة محفوظة في أرشيف Google Drive.',
    failed: 'أُعدّ ملف PDF للتنزيل، لكن تعذّرت أرشفته على Google Drive.',
    unconfirmed: 'أُعدّ ملف PDF للتنزيل، لكن لم يتأكد إرساله إلى الأرشيف.',
    tooLarge: 'أُعدّ ملف PDF للتنزيل فقط. تجاوز حجمه الحد المسموح به للأرشفة (50 ميغابايت).',
};
export async function queueNumberedExport(sb: AccountClient, order: Order, objects: ArchiveObject[], bytes: Uint8Array, fence: AbortSignal, copyGate?:{revision?:string}) {
    const copy = order.aji_copy_kind === 'administration';
    if (copy && !copyGate) return 'unconfirmed' as const;
    const copyPolicy = copy ? {copyPolicy:'administration-v1',approvalRevision:copyGate?.revision} : {};
    if (bytes.byteLength > 50 * 1024 * 1024) return 'tooLarge' as const;
    if (fence.aborted || objects.some(o => !o.id || !o.name)) return 'unconfirmed' as const;
    const { workState: _state, ...forms } = order.forms;
    const identity = [order.number, forms, objects.map(o=>[o.id,o.name,o.updated_at,o.metadata?.size])];
    const revision = await hash(JSON.stringify(['aji-drive-v1', canonical(identity)]));
    const signal = AbortSignal.any([fence, AbortSignal.timeout(45000)]);
    const exportId = crypto.randomUUID(), orderId = order.id;
    const reserve = () => sb.functions.invoke('aji-archive', { signal, body:{action:'reserve', orderId, exportId, revision, bytes:bytes.byteLength,...copyPolicy} });
    let reservation = await reserve();
    if (!signal.aborted && reservation.error && !(reservation.error.context instanceof Response)) reservation = await reserve();
    if (signal.aborted || reservation.error || !reservation.data?.id) return 'unconfirmed' as const;
    const { id, state, path, token } = reservation.data;
    if (accepted.has(state)) return state as Success;
    if (state !== 'staging' || typeof path !== 'string' || typeof token !== 'string') return 'unconfirmed' as const;
    const {error} = await sb.storage.from('aji-archive-stage').uploadToSignedUrl(path, token,
        new Blob([new Uint8Array(bytes).buffer], {type:'application/pdf'}), {upsert:false, contentType:'application/pdf'});
    if (signal.aborted) return 'unconfirmed' as const;
    if (error) {
        const check = await reserve();
        if (signal.aborted || check.error || check.data?.id !== id) return 'unconfirmed' as const;
        if (!accepted.has(check.data.state)) return check.data.state === 'staging' ? 'staging' as const : 'unconfirmed' as const;
        if (check.data.state === 'archived') return 'archived' as const;
    }
    const check = await sb.functions.invoke('aji-archive', {signal, body:{action:'status', orderId, exportId,...(copy?{copyPolicy:'administration-v1'}:{})}});
    return !check.error && accepted.has(check.data?.state) ? check.data.state as Success : 'queued' as const;
}
