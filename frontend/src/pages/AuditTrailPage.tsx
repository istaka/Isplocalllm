import { useEffect, useState } from 'react';
import {
  Box, Card, CardContent, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Chip,
} from '@mui/material';
import { lcApi } from '../api/services';
import type { AuditLog } from '../types';

export default function AuditTrailPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    lcApi.getGlobalAudit({ limit: 100 })
      .then(({ data }) => setLogs(data.logs))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const actionColors: Record<string, 'default' | 'primary' | 'success' | 'warning' | 'error'> = {
    lc_created: 'primary',
    document_uploaded: 'default',
    processing_started: 'warning',
    validation_completed: 'success',
    report_generated: 'success',
    user_login: 'default',
    processing_failed: 'error',
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Audit Trail</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Complete activity log for compliance and traceability.
      </Typography>

      <Card>
        <CardContent>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Timestamp</TableCell>
                  <TableCell>User</TableCell>
                  <TableCell>Action</TableCell>
                  <TableCell>Entity</TableCell>
                  <TableCell>Details</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} align="center">Loading...</TableCell></TableRow>
                ) : logs.length === 0 ? (
                  <TableRow><TableCell colSpan={5} align="center">No audit logs yet.</TableCell></TableRow>
                ) : (
                  logs.map((log) => (
                    <TableRow key={log._id}>
                      <TableCell>{new Date(log.createdAt).toLocaleString()}</TableCell>
                      <TableCell>{log.userId?.name || '—'}</TableCell>
                      <TableCell>
                        <Chip
                          label={log.action.replace(/_/g, ' ')}
                          size="small"
                          color={actionColors[log.action] || 'default'}
                        />
                      </TableCell>
                      <TableCell>{log.entityType}</TableCell>
                      <TableCell>
                        {log.details ? JSON.stringify(log.details).slice(0, 80) : '—'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>
    </Box>
  );
}
