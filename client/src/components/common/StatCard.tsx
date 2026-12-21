import type { ReactNode } from 'react';
import './StatCard.scss';

interface StatCardProps {
  icon: ReactNode;
  value: number;
  label: string;
  /** Turns the number into display text, e.g. seconds into "13 min". */
  format?: (value: number) => string;
}

/** One headline number on the Songs page stats row. */
const StatCard = ({
  icon,
  value,
  label,
  format = (n) => String(n),
}: StatCardProps) => (
  <div className="stat-card">
    <span className="stat-card__icon" aria-hidden="true">
      {icon}
    </span>
    <p className="stat-card__value">{format(value)}</p>
    <p className="stat-card__label">{label}</p>
  </div>
);

export default StatCard;
