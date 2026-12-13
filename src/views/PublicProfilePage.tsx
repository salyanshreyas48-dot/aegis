/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { PublicProfileView } from '../components/profile/PublicProfileView';

interface PublicProfilePageProps {
  targetUid: string;
  currentUser: any;
  userCategory: 'student' | 'senior';
  onNavigate: (view: string) => void;
  onBack?: () => void;
  backTarget?: string;
  onSelectScamModule?: (scamType: string) => void;
}

export const PublicProfilePage: React.FC<PublicProfilePageProps> = (props) => <PublicProfileView {...props} />;
