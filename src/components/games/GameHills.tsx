import React from 'react';

export interface GameHillsProps {
  /** Hill band height in dp (kept for API compatibility). */
  height?: number;
}

/**
 * P3 Cloud Glass: game screens sit on the plain lavender sky (05_game), so the old A2 green hills
 * draw nothing. Kept as a no-op so existing imports stay valid.
 */
export const GameHills: React.FC<GameHillsProps> = React.memo(() => null);
