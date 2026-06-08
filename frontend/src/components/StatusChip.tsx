import { Chip } from '@mui/material';
import type { LCStatus } from '../types';

const statusConfig: Record<LCStatus, { color: 'default' | 'info' | 'success' | 'error' | 'warning'; label: string }> = {
  pending: { color: 'default', label: 'Pending' },
  processing: { color: 'info', label: 'Processing' },
  validated: { color: 'success', label: 'Validated' },
  failed: { color: 'error', label: 'Failed' },
};

export default function StatusChip({ status }: { status: LCStatus }) {
  const config = statusConfig[status] || statusConfig.pending;
  return <Chip label={config.label} color={config.color} size="small" />;
}
