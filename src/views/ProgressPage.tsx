/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ProgressView } from '../components/progress/ProgressView';

interface ProgressPageProps {
  user: any;
  userStats: { xp: number; streak: number; longestStreak?: number; category: string };
  userProgress: any[];
  modules: any[];
  authorizedFetch: (url: string, activeUser: any, options?: RequestInit) => Promise<Response>;
  onSelectModule: (mod: any) => void;
  onNavigate: (view: string) => void;
  userCategory: string;
}

export const ProgressPage: React.FC<ProgressPageProps> = (props) => <ProgressView {...props} />;
