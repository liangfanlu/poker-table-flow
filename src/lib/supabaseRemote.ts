import { createClient } from '@supabase/supabase-js';
import type { RoomState } from '../engine/pokerStateMachine';
import { CLOUD_ENABLED, SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

/** 创建房间时房间号已被占用（数据库唯一约束 23505） */
export const ROOM_CODE_TAKEN = 'ROOM_CODE_TAKEN';

const client = CLOUD_ENABLED
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      realtime: { params: { eventsPerSecond: 10 } },
    })
  : null;

function requireClient() {
  if (!client) throw new Error('云端模式未配置 Supabase 环境变量');
  return client;
}

export async function fetchCloudRoom(roomId: string): Promise<RoomState | null> {
  const { data, error } = await requireClient()
    .from('rooms')
    .select('state')
    .eq('id', roomId)
    .maybeSingle();
  if (error) throw new Error(`读取房间失败：${error.message}`);
  const state = (data as { state?: RoomState } | null)?.state;
  return state ?? null;
}

export async function insertCloudRoom(state: RoomState): Promise<void> {
  const { error } = await requireClient().from('rooms').insert({
    id: state.roomId,
    state,
  });
  if (error) {
    if (error.code === '23505') {
      const conflict = new Error('房间号已被占用') as Error & { code?: string };
      conflict.code = ROOM_CODE_TAKEN;
      throw conflict;
    }
    throw new Error(`创建房间失败：${error.message}`);
  }
}

/** 全量写入新快照；返回 false 表示房间已不存在（被解散或删除） */
export async function updateCloudRoom(state: RoomState): Promise<boolean> {
  const { data, error } = await requireClient()
    .from('rooms')
    .update({ state, updated_at: new Date().toISOString() })
    .eq('id', state.roomId)
    .select('id');
  if (error) throw new Error(`同步失败：${error.message}`);
  return Array.isArray(data) && data.length > 0;
}

export async function deleteCloudRoom(roomId: string): Promise<void> {
  const { error } = await requireClient().from('rooms').delete().eq('id', roomId);
  if (error) throw new Error(`删除房间失败：${error.message}`);
}

export interface RoomSubscriptionHandlers {
  onState: (state: RoomState) => void;
  onDeleted: () => void;
  onOnline?: () => void;
}

/** 订阅指定房间的快照变化与删除事件，返回取消订阅函数 */
export function subscribeCloudRoom(
  roomId: string,
  handlers: RoomSubscriptionHandlers,
): () => void {
  const supabase = requireClient();
  const channel = supabase
    .channel(`room-${roomId}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
      (payload) => {
        const state = (payload.new as { state?: RoomState } | null)?.state;
        if (state && state.roomId === roomId) handlers.onState(state);
      },
    )
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
      () => handlers.onDeleted(),
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') handlers.onOnline?.();
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}
