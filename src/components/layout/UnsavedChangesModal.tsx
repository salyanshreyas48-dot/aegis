/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface UnsavedChangesModalProps {
  pendingNavView: string | null;
  onStay: () => void;
  onDiscardAndLeave: (targetView: string) => void;
}

export const UnsavedChangesModal: React.FC<UnsavedChangesModalProps> = ({
  pendingNavView,
  onStay,
  onDiscardAndLeave,
}) => {
  if (!pendingNavView) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unsaved-nav-title"
    >
      <div className="aegis-scale-in bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
        <h3 id="unsaved-nav-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Unsaved Profile Changes
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          You have unsaved changes in your profile settings. If you leave now, those edits will be discarded.
        </p>
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onStay}
            className="min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Stay &amp; Review
          </button>
          <button
            type="button"
            onClick={() => onDiscardAndLeave(pendingNavView)}
            className="min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer"
          >
            Discard &amp; Leave
          </button>
        </div>
      </div>
    </div>
  );
};
