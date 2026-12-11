/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import type { ToastMessage } from '../../types/user';
import { ToastBanner } from '../common/StateFeedback';

interface GlobalToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const GlobalToast: React.FC<GlobalToastProps> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  return <ToastBanner type={toast.type} message={toast.text} onDismiss={onDismiss} />;
};
