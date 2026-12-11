/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ChallengesView } from '../components/challenges/ChallengesView';

interface ChallengesPageProps {
  user: any;
  userStats: { xp: number; streak: number; longestStreak?: number; category: string };
  modules: any[];
  userProgress: any[];
  todayChallenge: any;
  onGenerateDailyChallenge: (options?: {
    seenScenarioKeys?: string[];
    seenTitles?: string[];
  }) => Promise<any>;
  onGenerateWeeklyChallenge: (options?: {
    seenScenarioKeys?: string[];
    seenTitles?: string[];
    weekId?: string;
  }) => Promise<any>;
  onEvaluateChallenge: (payload: {
    challengeType: 'daily' | 'weekly';
    scenarioKey?: string;
    scenarioTitle: string;
    scamType: string;
    scenarioPrompt: string;
    redFlags: string[];
    correctAction: string;
    userResponses: string[];
  }) => Promise<any>;
  onSubmitChallengeResult: (
    challengeId: string,
    score: number,
    xp: number,
    details?: {
      type: 'daily' | 'weekly';
      title: string;
      scenarioKey?: string;
      scenario?: any;
      evaluation?: any;
      userResponses?: string[];
      topicsUsed?: string[];
    }
  ) => Promise<void>;
  onNavigate: (view: string) => void;
  userCategory: string;
}

export const ChallengesPage: React.FC<ChallengesPageProps> = (props) => <ChallengesView {...props} />;
