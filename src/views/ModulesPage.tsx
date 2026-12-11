/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ModulesView } from '../components/modules/ModulesView';

interface ModulesPageProps {
  modules: any[];
  modulesLoading?: boolean;
  modulesError?: string | null;
  onRetryModules?: () => Promise<void> | void;
  userProgress: any[];
  selectedModule: any;
  onSelectModule: (mod: any) => void;
  onBackToModules: () => void;
  onCompleteLesson: (moduleId: string, lessonId: string) => Promise<{ xpEarned: number; isNewLesson: boolean } | void>;
  onSubmitScenario: (
    scamType: string,
    scenarioPrompt: string,
    userAnswer: string,
    scenarioKey?: string
  ) => Promise<any>;
  userCategory: string;
}

export const ModulesPage: React.FC<ModulesPageProps> = (props) => <ModulesView {...props} />;
