import type { AccountClient } from './accountSlots';
import { BUCKET } from './supabase';
import type { ArchiveObject } from './numberedExport';

export async function listOrderAttachments(client: AccountClient, owner: string, orderId: string): Promise<ArchiveObject[]> {
    const objects: ArchiveObject[] = [], seen = new Set<string>();
    for (let offset = 0; ; offset += 100) {
        const { data, error } = await client.storage.from(BUCKET).list(`${owner}/${orderId}`, {sortBy:{column:'name',order:'asc'},limit:100,offset});
        if (error || !data) throw new Error('تعذّر التحقق من المرفقات.');
        for (const item of data) {
            if (item.name === '.emptyFolderPlaceholder') continue;
            if (!item.name || seen.has(item.name)) throw new Error('لم تكتمل قائمة المرفقات.');
            seen.add(item.name); objects.push(item);
        }
        if (data.length < 100) return objects;
    }
}
export const attachmentLabel = (name: string) => name.replace(/^\d{10,}[_-]/,'') || name;
export const isAttachmentPhoto = (name: string) => /\.(?:jpe?g|png|gif|webp)$/i.test(name);
