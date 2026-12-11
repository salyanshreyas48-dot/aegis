/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { CommunityView } from '../components/community/CommunityView';

interface CommunityPageProps {
  user: { uid: string; displayName?: string | null };
  userCategory: 'student' | 'senior';
  modules: any[];
  onLearnScamModule: (scamType: string) => void;
  onShowToast?: (type: 'success' | 'error', text: string) => void;
  onNavigate?: (view: string) => void;
}

export const CommunityPage: React.FC<CommunityPageProps> = (props) => <CommunityView {...props} />;
