import React, { useEffect, useState } from 'react';
import { Category } from '../types';
import { CATEGORY_STYLES } from '../data/seed';
import { CategoryIcon } from './CategoryIcon';

interface RecipeCoverProps {
  image?: string;
  title: string;
  category: Category;
  className?: string;
  iconClassName?: string;
}

export const RecipeCover: React.FC<RecipeCoverProps> = ({
  image,
  title,
  category,
  className = 'w-full h-full object-cover',
  iconClassName = 'w-7 h-7',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [image]);

  if (image && !failed) {
    return (
      <img
        src={image}
        alt={title}
        className={className}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    );
  }

  const style = CATEGORY_STYLES[category];
  return (
    <div
      className={`${className} ${style.bg} ${style.text} flex items-center justify-center`}
      aria-label={title}
    >
      <CategoryIcon category={category} className={iconClassName} strokeWidth={1.8} />
    </div>
  );
};
