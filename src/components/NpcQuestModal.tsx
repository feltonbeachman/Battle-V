import React, { useEffect, useState } from 'react';
import { parseDialogueHighlights } from '../game/dialogueHighlight';
import { pickSynthesizedLoreLine } from '../game/lore';
import type { DaggerfallQuest, HudSnapshot, RpActionKind, TownNpc } from '../game/types';

interface NpcQuestModalProps {
  hud: HudSnapshot;
  npc: TownNpc;
  onClose: () => void;
  onAcceptQuest: (npcId: string) => DaggerfallQuest | null;
  onAcceptAndEnterDungeon: (npcId: string) => void;
  onTurnInQuest: (npcId: string) => void;
  onCompleteNonCombatQuest: (npcId: string) => void;
  onEnterQuestDungeon: (questId: string) => void;
  onOpenWorldMap: () => void;
  onRpAction: (action: RpActionKind, targetName: string) => string;
}

function renderHighlightedDialogue(
  text: string,
  dungeonName?: string | null,
  destinationName?: string | null,
): React.ReactNode {
  const segments = parseDialogueHighlights(text, { dungeonName, destinationName });
  if (segments.length === 1 && segments[0].tone === 'plain') return text;
  return segments.map((seg, idx) =>
    seg.tone === 'dungeon' ? (
      <span key={idx} className="text-[#f87171] font-semibold">
        {seg.text}
      </span>
    ) : seg.tone === 'destination' ? (
      <span key={idx} className="text-[#60a5fa] font-semibold">
        {seg.text}
      </span>
    ) : (
      <React.Fragment key={idx}>{seg.text}</React.Fragment>
    ),
  );
}

export const NpcQuestModal: React.FC<NpcQuestModalProps> = ({
  hud,
  npc,
  onClose,
  onAcceptQuest,
  onTurnInQuest,
  onCompleteNonCombatQuest,
  onEnterQuestDungeon,
  onOpenWorldMap,
}) => {
  const [spokenText, setSpokenText] = useState<string>(npc.greeting);
  const [rumorStep, setRumorStep] = useState<number>(0);

  useEffect(() => {
    setSpokenText(npc.greeting);
    setRumorStep(0);
  }, [npc.id, npc.greeting]);

  const incomingErrands = hud.activeQuests.filter(
    (q) =>
      q.isNonCombat &&
      q.status === 'active' &&
      q.targetSettlementId === hud.currentSettlement.id &&
      (!q.recipientNpcId || q.recipientNpcId === npc.id),
  );

  const activeMatch = npc.quest
    ? hud.activeQuests.find((q) => q.id === npc.quest!.id) ?? null
    : null;

  const isReadyToTurnIn = activeMatch?.status === 'readyToTurnIn';
  const isActive = activeMatch?.status === 'active';
  const isAvailable = Boolean(npc.quest && !activeMatch && npc.quest.status === 'available');
  const isDungeonQuest = Boolean(
    npc.quest && !npc.quest.isNonCombat && (isAvailable || isActive || isReadyToTurnIn),
  );
  const isFetchQuest = Boolean(
    npc.quest && npc.quest.isNonCombat && (isAvailable || isActive || isReadyToTurnIn),
  );
  const fetchDestName =
    isFetchQuest && npc.quest
      ? npc.quest.targetSettlementName ?? null
      : incomingErrands.length > 0
        ? incomingErrands[0].targetSettlementName ?? hud.currentSettlement.name
        : null;

  let displayText = spokenText;
  if (incomingErrands.length > 0 && spokenText === npc.greeting) {
    const err = incomingErrands[0];
    displayText = err.completionDialogue || `${err.summary}`;
  } else if (isReadyToTurnIn && npc.quest && spokenText === npc.greeting) {
    displayText = `You returned with ${npc.quest.relicName}. Take your reward of ${npc.quest.rewardGold}G.`;
  } else if (isAvailable && npc.quest && spokenText === npc.greeting) {
    displayText = `${npc.greeting} ${npc.quest.summary}`;
  }

  const handleTalkMore = () => {
    const nextStep = rumorStep + 1;
    setRumorStep(nextStep);
    if (nextStep === 1 && npc.rumor) {
      setSpokenText(npc.rumor);
    } else {
      setSpokenText(
        pickSynthesizedLoreLine(
          npc.name,
          hud.currentSettlement.name,
          nextStep,
        ),
      );
    }
  };

  return (
    <div
      data-testid="npc-quest-modal"
      className="fixed inset-0 z-40 flex flex-col items-center justify-center px-6 select-none"
      style={{ backgroundColor: 'rgba(6, 7, 10, 0.5)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[740px] text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kf-tall text-[32px] tracking-[0.16em] uppercase text-[#c4d0e6] kf-text-shadow mb-3">
          {npc.name}
        </div>

        <p className="kf-dialogue-text text-[25px] sm:text-[27px] leading-[1.62] text-[#f2f5f8]">
          {renderHighlightedDialogue(
            displayText,
            isDungeonQuest && npc.quest ? npc.quest.targetDungeonName : null,
            fetchDestName,
          )}
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
          {incomingErrands.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onCompleteNonCombatQuest(npc.id);
                setSpokenText('It is done. Safe travels.');
              }}
              className="kf-btn kf-btn-active kf-tall px-6 py-2 text-[26px] tracking-[0.12em] uppercase cursor-pointer"
            >
              {incomingErrands[0].turnInActionLabel || 'DELIVER'}
            </button>
          )}

          {isReadyToTurnIn && (
            <button
              type="button"
              onClick={() => {
                onTurnInQuest(npc.id);
                setSpokenText('Your debt is paid. May you survive what lies ahead.');
              }}
              className="kf-btn kf-btn-active kf-tall px-6 py-2 text-[26px] tracking-[0.12em] uppercase cursor-pointer"
            >
              CLAIM REWARD
            </button>
          )}

          {/* Must ACCEPT first — ENTER DUNGEON only appears after quest is accepted */}
          {isAvailable && npc.quest && (
            <button
              type="button"
              data-testid="npc-accept-quest-btn"
              onClick={() => {
                const accepted = onAcceptQuest(npc.id);
                if (accepted) {
                  setSpokenText(
                    accepted.isNonCombat
                      ? `Find ${accepted.recipientName ?? 'my contact'} in ${accepted.targetSettlementName ?? 'the next town'}.`
                      : `The entrance to ${accepted.targetDungeonName} is now open to you.`,
                  );
                }
              }}
              className="kf-btn kf-btn-active kf-tall px-6 py-2 text-[26px] tracking-[0.12em] uppercase cursor-pointer"
            >
              ACCEPT
            </button>
          )}

          {isActive && activeMatch && !activeMatch.isNonCombat && (
            <button
              type="button"
              data-testid="npc-enter-dungeon-btn"
              onClick={() => onEnterQuestDungeon(activeMatch.id)}
              className="kf-btn kf-btn-active kf-tall px-6 py-2 text-[26px] tracking-[0.12em] uppercase cursor-pointer"
            >
              ENTER DUNGEON
            </button>
          )}

          {isActive && activeMatch && activeMatch.isNonCombat && (
            <button
              type="button"
              onClick={onOpenWorldMap}
              className="kf-btn kf-tall px-6 py-2 text-[26px] tracking-[0.12em] uppercase cursor-pointer"
            >
              WORLD MAP
            </button>
          )}

          {!npc.quest && incomingErrands.length === 0 && (
            <button
              type="button"
              onClick={handleTalkMore}
              className="kf-btn kf-tall px-6 py-2 text-[26px] tracking-[0.12em] uppercase cursor-pointer"
            >
              TALK
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="kf-btn kf-tall px-6 py-2 text-[26px] tracking-[0.12em] uppercase cursor-pointer"
          >
            RETURN
          </button>
        </div>
      </div>
    </div>
  );
};
