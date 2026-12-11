/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Dashboard } from '../components/dashboard/Dashboard';
import type { UserProfileData } from '../types/user';

interface DashboardPageProps {
  user: any;
  userStats: { xp: number; streak: number; longestStreak?: number; category: string };
  userProfile?: UserProfileData | null;
  modules: any[];
  modulesLoading?: boolean;
  userProgress: any[];
  todayChallenge: any;
  onNavigate: (view: string) => void;
  onSelectModule: (mod: any) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = (props) => <Dashboard {...props} />;
