import { Chip } from '@mui/material';

const severityColors: Record<string, 'default' | 'info' | 'warning' | 'error'> = {
  low: 'default',
  medium: 'info',
  high: 'warning',
  critical: 'error',
};

export default function SeverityChip({ severity }: { severity: string }) {
  return (
    <Chip
      label={severity.toUpperCase()}
      color={severityColors[severity] || 'default'}
      size="small"
      variant="outlined"
    />
  );
}
