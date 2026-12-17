import React, { useEffect, useState } from 'react';
import { parseDialogueHighlights } from '../game/dialogueHighlight';
import { CASTLE_JESTER_JESTS, pickSynthesizedLoreLine } from '../game/lore';
import type { DaggerfallQuest, HudSnapshot, RpActionKind, TavernPatron } from '../game/types';

interface InteriorPatronModalProps {
  hud: HudSnapshot;
  patron: TavernPatron;
  onRpAction: (action: RpActionKind, targetName: string) => string;
  onAcceptRulerQuest?: (patronId: string) => DaggerfallQuest | null;
  onAcceptRulerQuestAndEnter?: (patronId: string) => void;
  onTurnInRulerQuest?: (patronId: string) => void;
  onEnterQuestDungeon?: (questId: string) => void;
  onOpenWorldMap?: () => void;
  onCompleteCourierQuests?: () => void;
  onClose: () => void;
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

export const InteriorPatronModal: React.FC<InteriorPatronModalProps> = ({
  hud,
  patron,
  onAcceptRulerQuest,
  onTurnInRulerQuest,
  onEnterQuestDungeon,
  onOpenWorldMap,
  onClose,
}) => {
  const [spokenLine, setSpokenLine] = useState<string>(patron.chatter || patron.line);
  const [jestIdx, setJestIdx] = useState<number>(0);
  const [rumorStep, setRumorStep] = useState<number>(0);

  useEffect(() => {
    setSpokenLine(patron.chatter || patron.line);
    setRumorStep(0);
  }, [patron.id, patron.chatter, patron.line]);

  const isRuler = patron.role === 'ruler';
  const isJester = patron.role === 'jester';
  const rulerQuest = isRuler ? patron.quest ?? null : null;
  const activeMatch = rulerQuest
    ? hud.activeQuests.find((q) => q.id === rulerQuest.id) ?? null
    : null;
  const isReadyToTurnIn = activeMatch?.status === 'readyToTurnIn';
  const isActiveQuest = activeMatch?.status === 'active';
  const isAvailableQuest = Boolean(rulerQuest && !activeMatch && rulerQuest.status === 'available');
  const isDungeonQuest = Boolean(
    rulerQuest && !rulerQuest.isNonCombat && (isAvailableQuest || isActiveQuest || isReadyToTurnIn),
  );
  const isFetchQuest = Boolean(
    rulerQuest && rulerQuest.isNonCombat && (isAvailableQuest || isActiveQuest || isReadyToTurnIn),
  );

  let displayLine = spokenLine;
  if (isAvailableQuest && rulerQuest && spokenLine === (patron.chatter || patron.line)) {
    displayLine = `${spokenLine} ${rulerQuest.summary}`;
  } else if (isReadyToTurnIn && rulerQuest && spokenLine === (patron.chatter || patron.line)) {
    displayLine = `You bring ${rulerQuest.relicName}. The crown rewards you with ${rulerQuest.rewardGold}G.`;
  }

  const handleTalkMore = () => {
    if (isJester) {
      const next = (jestIdx + 1) % CASTLE_JESTER_JESTS.length;
      setJestIdx(next);
      setSpokenLine(CASTLE_JESTER_JESTS[next]);
      return;
    }
    const nextStep = rumorStep + 1;
    setRumorStep(nextStep);
    setSpokenLine(
      pickSynthesizedLoreLine(
        patron.name,
        hud.currentSettlement.name,
        nextStep,
      ),
    );
  };

  return (
    <div
      data-testid="interior-patron-modal"
      className="fixed inset-0 z-40 flex flex-col items-center justify-center px-6 select-none"
      style={{ backgroundColor: 'rgba(6, 7, 10, 0.5)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[740px] text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kf-tall text-[32px] tracking-[0.16em] uppercase text-[#c4d0e6] kf-text-shadow mb-3">
          {patron.name}
        </div>

        <p className="kf-dialogue-text text-[25px] sm:text-[27px] leading-[1.62] text-[#f2f5f8]">
          {renderHighlightedDialogue(
            displayLine,
            isDungeonQuest && rulerQuest ? rulerQuest.targetDungeonName : null,
            isFetchQuest && rulerQuest ? rulerQuest.targetSettlementName ?? null : null,
          )}
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
          {isReadyToTurnIn && onTurnInRulerQuest && (
            <button
              type="button"
              onClick={() => {
                onTurnInRulerQuest(patron.id);
                setSpokenLine('The throne remembers your service.');
              }}
              className="kf-btn kf-btn-active kf-tall px-6 py-2 text-[26px] tracking-[0.12em] uppercase cursor-pointer"
            >
              CLAIM REWARD
            </button>
          )}

          {/* Must ACCEPT first — ENTER DUNGEON only appears after quest is accepted */}
          {isAvailableQuest && rulerQuest && onAcceptRulerQuest && (
            <button
              type="button"
              onClick={() => {
                const q = onAcceptRulerQuest(patron.id);
                if (q) setSpokenLine(`Do not fail me in ${q.targetDungeonName}.`);
              }}
              className="kf-btn kf-btn-active kf-tall px-6 py-2 text-[26px] tracking-[0.12em] uppercase cursor-pointer"
            >
              ACCEPT
            </button>
          )}

          {isActiveQuest && activeMatch && !activeMatch.isNonCombat && onEnterQuestDungeon && (
            <button
              type="button"
              onClick={() => onEnterQuestDungeon(activeMatch.id)}
              className="kf-btn kf-btn-active kf-tall px-6 py-2 text-[26px] tracking-[0.12em] uppercase cursor-pointer"
            >
              ENTER DUNGEON
            </button>
          )}

          {isActiveQuest && activeMatch && activeMatch.isNonCombat && onOpenWorldMap && (
            <button
              type="button"
              onClick={onOpenWorldMap}
              className="kf-btn kf-btn-active kf-tall px-6 py-2 text-[26px] tracking-[0.12em] uppercase cursor-pointer"
            >
              WORLD MAP
            </button>
          )}

          {!rulerQuest && (
            <button
              type="button"
              onClick={handleTalkMore}
              className="kf-btn kf-tall px-6 py-2 text-[26px] tracking-[0.12em] uppercase cursor-pointer"
            >
              {isJester ? 'JEST' : 'TALK'}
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
