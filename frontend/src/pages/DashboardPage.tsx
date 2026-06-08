import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, Grid, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Button, Chip,
} from '@mui/material';
import { Add, CheckCircle, Error, HourglassEmpty, Sync } from '@mui/icons-material';
import { lcApi } from '../api/services';
import StatusChip from '../components/StatusChip';
import type { LCRecord } from '../types';

export default function DashboardPage() {
  const [records, setRecords] = useState<LCRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    lcApi.list({ limit: 50 })
      .then(({ data }) => setRecords(data.records))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const stats = {
    total: records.length,
    validated: records.filter((r) => r.status === 'validated').length,
    processing: records.filter((r) => r.status === 'processing').length,
    withDiscrepancies: records.filter((r) => r.validationResult && !r.validationResult.isValid).length,
  };

  const statCards = [
    { label: 'Total LC Cases', value: stats.total, icon: <HourglassEmpty />, color: '#1565C0' },
    { label: 'Validated', value: stats.validated, icon: <CheckCircle />, color: '#2E7D32' },
    { label: 'Processing', value: stats.processing, icon: <Sync />, color: '#0288D1' },
    { label: 'With Discrepancies', value: stats.withDiscrepancies, icon: <Error />, color: '#D32F2F' },
  ];

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">Dashboard</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => navigate('/upload')}>
          New LC Case
        </Button>
      </Box>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        {statCards.map((card) => (
          <Grid item xs={12} sm={6} md={3} key={card.label}>
            <Card>
              <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ color: card.color, fontSize: 40 }}>{card.icon}</Box>
                <Box>
                  <Typography variant="h4" fontWeight={700}>{card.value}</Typography>
                  <Typography color="text.secondary" variant="body2">{card.label}</Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>Recent LC Cases</Typography>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Reference</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>LC Number</TableCell>
                  <TableCell>Validation</TableCell>
                  <TableCell>Created</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={6} align="center">Loading...</TableCell></TableRow>
                ) : records.length === 0 ? (
                  <TableRow><TableCell colSpan={6} align="center">No LC cases yet. Create one to get started.</TableCell></TableRow>
                ) : (
                  records.map((record) => (
                    <TableRow key={record._id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/lc/${record._id}`)}>
                      <TableCell sx={{ fontWeight: 600 }}>{record.referenceNumber}</TableCell>
                      <TableCell><StatusChip status={record.status} /></TableCell>
                      <TableCell>{record.extractedFields?.lcNumber || '—'}</TableCell>
                      <TableCell>
                        {record.validationResult ? (
                          <Chip
                            label={record.validationResult.isValid ? 'Compliant' : `${record.validationResult.discrepancyCount} issues`}
                            color={record.validationResult.isValid ? 'success' : 'error'}
                            size="small"
                          />
                        ) : '—'}
                      </TableCell>
                      <TableCell>{new Date(record.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <Button size="small" onClick={(e) => { e.stopPropagation(); navigate(`/lc/${record._id}`); }}>
                          View
                        </Button>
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
