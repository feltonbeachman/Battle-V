export type DialogueSegmentTone = 'plain' | 'dungeon' | 'destination';

export interface DialogueSegment {
  text: string;
  tone: DialogueSegmentTone;
}

function escapeRegex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Splits NPC dialogue into styled segments:
 * - Dungeon quest targets (`dungeonName`, optionally followed by `(Floor N)`) -> `'dungeon'` (red)
 * - Fetch/delivery quest destinations (`destinationName`, optionally followed by `(Province)`) -> `'destination'` (blue)
 */
export function parseDialogueHighlights(
  text: string,
  opts: {
    dungeonName?: string | null;
    destinationName?: string | null;
  },
): DialogueSegment[] {
  const dungeonName = opts.dungeonName?.trim() || null;
  const destinationName = opts.destinationName?.trim() || null;

  if (!dungeonName && !destinationName) {
    return [{ text, tone: 'plain' }];
  }

  const patterns: string[] = [];
  if (dungeonName) {
    patterns.push(`${escapeRegex(dungeonName)}(?:\\s*\\(Floor\\s*\\d+\\))?`);
  }
  if (destinationName && destinationName.toLowerCase() !== dungeonName?.toLowerCase()) {
    patterns.push(`${escapeRegex(destinationName)}(?:\\s*\\([^)]+\\))?`);
  }

  if (patterns.length === 0) {
    return [{ text, tone: 'plain' }];
  }

  const re = new RegExp(`(${patterns.join('|')})`, 'gi');
  const rawParts = text.split(re);
  const dungeonLower = dungeonName?.toLowerCase() ?? null;
  const destLower = destinationName?.toLowerCase() ?? null;

  const segments: DialogueSegment[] = [];
  for (let i = 0; i < rawParts.length; i++) {
    const part = rawParts[i];
    if (!part) continue;
    if (i % 2 === 1) {
      const lower = part.toLowerCase();
      const tone: DialogueSegmentTone =
        dungeonLower && lower.startsWith(dungeonLower)
          ? 'dungeon'
          : destLower && lower.startsWith(destLower)
            ? 'destination'
            : 'plain';
      segments.push({ text: part, tone });
    } else {
      segments.push({ text: part, tone: 'plain' });
    }
  }
  return segments.length > 0 ? segments : [{ text, tone: 'plain' }];
}
