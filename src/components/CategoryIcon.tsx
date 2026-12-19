import React from 'react';
import { Salad, UtensilsCrossed, CakeSlice, Zap } from 'lucide-react';
import { Category } from '../types';

interface CategoryIconProps {
  category: Category;
  className?: string;
  strokeWidth?: number;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  category,
  className = 'w-5 h-5',
  strokeWidth = 2,
}) => {
  switch (category) {
    case 'Entrées':
      return <Salad className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'Plats':
      return <UtensilsCrossed className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'Desserts':
      return <CakeSlice className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'Rapide':
      return <Zap className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
};
