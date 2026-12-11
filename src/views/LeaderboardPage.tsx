/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { LeaderboardView } from '../components/leaderboard/LeaderboardView';
import type { UserProfileData } from '../types/user';

interface LeaderboardPageProps {
  user: any;
  userStats: { xp: number; streak: number; longestStreak?: number; category: string };
  userProfile?: UserProfileData | null;
  onNavigate?: (view: string) => void;
}

export const LeaderboardPage: React.FC<LeaderboardPageProps> = (props) => <LeaderboardView {...props} />;
