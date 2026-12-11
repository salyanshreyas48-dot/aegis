/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { CategorySelection } from '../components/common/CategorySelection';

interface CategorySelectionViewProps {
  onSelectCategory: (category: 'student' | 'senior') => Promise<void> | void;
  onSignOut: () => Promise<void> | void;
}

export const CategorySelectionView: React.FC<CategorySelectionViewProps> = ({
  onSelectCategory,
  onSignOut,
}) => <CategorySelection onSelectCategory={onSelectCategory} onSignOut={onSignOut} />;
