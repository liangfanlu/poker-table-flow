import { useEffect, useRef } from 'react';
import type { RoomState } from '../engine/pokerStateMachine';
import { playTurnChime } from '../lib/sound';

function vibrate(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(200);
    }
  } catch {
    // 部分浏览器（如 iOS Safari）不支持震动，静默忽略
  }
}

/**
 * 轮到当前视角玩家行动时响一声并震动。
 * 初次进入页面不提示；之后行动人切换到“我”，或本地演示切换到当前行动人视角时触发。
 */
export function useTurnAlert(room: RoomState, viewerId: string | null, muted: boolean): void {
  const prevActorRef = useRef<string | null>(room.currentActorId);
  const prevViewerRef = useRef<string | null>(viewerId);

  useEffect(() => {
    const actor = room.currentActorId;
    const actorIsViewer = actor !== null && actor === viewerId;
    const actorChangedToMe = actorIsViewer && prevActorRef.current !== actor;
    const viewerChangedToActor = actorIsViewer && prevViewerRef.current !== viewerId;

    if (actorChangedToMe || viewerChangedToActor) {
      if (!muted) playTurnChime();
      vibrate();
    }

    prevActorRef.current = actor;
    prevViewerRef.current = viewerId;
  }, [room.currentActorId, viewerId, muted]);
}
