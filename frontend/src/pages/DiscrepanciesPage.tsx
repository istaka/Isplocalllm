import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Chip,
} from '@mui/material';
import { lcApi } from '../api/services';
import StatusChip from '../components/StatusChip';
import SeverityChip from '../components/SeverityChip';
import type { LCRecord } from '../types';

interface DiscrepancyRow {
  lcId: string;
  referenceNumber: string;
  status: LCRecord['status'];
  type: string;
  severity: string;
  message: string;
}

export default function DiscrepanciesPage() {
  const [rows, setRows] = useState<DiscrepancyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    async function load() {
      try {
        const { data } = await lcApi.list({ limit: 100 });
        const discrepancyRows: DiscrepancyRow[] = [];

        for (const record of data.records) {
          if (record.validationResult && !record.validationResult.isValid) {
            try {
              const { data: valData } = await lcApi.getValidation(record._id);
              for (const d of valData.discrepancies) {
                discrepancyRows.push({
                  lcId: record._id,
                  referenceNumber: record.referenceNumber,
                  status: record.status,
                  type: d.type,
                  severity: d.severity,
                  message: d.message,
                });
              }
            } catch { /* skip */ }
          }
        }
        setRows(discrepancyRows);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Discrepancy Dashboard</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        All detected discrepancies across LC validation cases.
      </Typography>

      <Card>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
            <Chip label={`${rows.length} Total Discrepancies`} color="error" />
            <Chip label={`${new Set(rows.map((r) => r.lcId)).size} Affected Cases`} />
          </Box>

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>LC Reference</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Discrepancy Type</TableCell>
                  <TableCell>Severity</TableCell>
                  <TableCell>Message</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} align="center">Loading...</TableCell></TableRow>
                ) : rows.length === 0 ? (
                  <TableRow><TableCell colSpan={5} align="center">No discrepancies found. All cases are compliant.</TableCell></TableRow>
                ) : (
                  rows.map((row, i) => (
                    <TableRow
                      key={i} hover sx={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/lc/${row.lcId}`)}
                    >
                      <TableCell sx={{ fontWeight: 600 }}>{row.referenceNumber}</TableCell>
                      <TableCell><StatusChip status={row.status} /></TableCell>
                      <TableCell>{row.type.replace(/_/g, ' ')}</TableCell>
                      <TableCell><SeverityChip severity={row.severity} /></TableCell>
                      <TableCell>{row.message}</TableCell>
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
