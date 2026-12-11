/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ProfileView } from '../components/profile/ProfileView';
import type { AppearanceSettings, ReauthOptions, UserProfileData } from '../types/user';

interface ProfilePageProps {
  user: any;
  userStats: {
    xp: number;
    streak: number;
    longestStreak?: number;
    category: 'student' | 'senior';
  };
  userProfile: UserProfileData;
  userProgress: any[];
  modulesCount: number;
  onUpdateProfile: (updatedFields: Partial<UserProfileData> & { notificationPreferences?: boolean }) => Promise<void>;
  onAppearanceChange: (next: AppearanceSettings, persist: boolean) => Promise<void> | void;
  onResetProgress: () => Promise<void>;
  onDeleteAccount: (reauthOptions: ReauthOptions) => Promise<void>;
  onSignOut: () => Promise<void> | void;
  onDirtyChange: (dirty: boolean) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = (props) => <ProfileView {...props} />;
