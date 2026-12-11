/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { NotFoundView } from '../components/common/NotFoundView';

interface NotFoundPageProps {
  attemptedPath: string;
  userCategory?: string;
  onGoDashboard: () => void;
  onGoBack: () => void;
  onNavigate: (view: string) => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = (props) => <NotFoundView {...props} />;
