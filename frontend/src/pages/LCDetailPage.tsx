import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, Typography, Grid, Button, Alert, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Chip, LinearProgress, Divider,
} from '@mui/material';
import { ArrowBack, PlayArrow, Download, Refresh } from '@mui/icons-material';
import { lcApi } from '../api/services';
import StatusChip from '../components/StatusChip';
import SeverityChip from '../components/SeverityChip';
import type { LCRecord, Document, ValidationResult } from '../types';
import { DOCUMENT_TYPES } from '../types';

export default function LCDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [lc, setLC] = useState<LCRecord | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  const fetchData = async () => {
    if (!id) return;
    try {
      const { data } = await lcApi.get(id);
      setLC(data.lc);
      setDocuments(data.documents);
      if (data.validation) {
        setValidation({
          isValid: data.validation.isValid,
          discrepancies: data.validation.discrepancies,
          extractedFields: data.lc.extractedFields,
          aiExplanations: data.lc.aiExplanations,
          validatedAt: data.validation.executedAt || data.validation.validatedAt || '',
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(() => {
      if (lc?.status === 'processing') fetchData();
    }, 3000);
    return () => clearInterval(interval);
  }, [id, lc?.status]);

  const handleProcess = async () => {
    if (!id) return;
    setProcessing(true);
    await lcApi.process(id);
    setLC((prev) => prev ? { ...prev, status: 'processing' } : prev);
    setProcessing(false);
  };

  const handleDownloadReport = async () => {
    if (!id) return;
    try {
      await lcApi.generateReport(id);
      const { data } = await lcApi.downloadReport(id);
      const url = window.URL.createObjectURL(new Blob([data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = `LC-Report-${lc?.referenceNumber}.pdf`;
      link.click();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <LinearProgress />;
  if (!lc) return <Alert severity="error">LC record not found</Alert>;

  const fieldLabels: [string, keyof typeof lc.extractedFields][] = [
    ['LC Number', 'lcNumber'],
    ['Beneficiary', 'beneficiary'],
    ['Applicant', 'applicant'],
    ['Invoice Number', 'invoiceNumber'],
    ['Invoice Amount', 'invoiceAmount'],
    ['Currency', 'currency'],
    ['Shipment Date', 'shipmentDate'],
    ['Expiry Date', 'expiryDate'],
    ['Port of Loading', 'portOfLoading'],
    ['Port of Discharge', 'portOfDischarge'],
  ];

  return (
    <Box>
      <Button startIcon={<ArrowBack />} onClick={() => navigate('/')} sx={{ mb: 2 }}>Back to Dashboard</Button>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h4">{lc.referenceNumber}</Typography>
          <Typography color="text.secondary">{lc.description}</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <StatusChip status={lc.status} />
          {lc.status === 'pending' && (
            <Button variant="contained" startIcon={<PlayArrow />} onClick={handleProcess} disabled={processing}>
              Process
            </Button>
          )}
          {lc.status === 'processing' && <Chip label="Processing..." color="info" icon={<Refresh />} />}
          {validation && (
            <Button variant="outlined" startIcon={<Download />} onClick={handleDownloadReport}>
              Download Report
            </Button>
          )}
        </Box>
      </Box>

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Extracted Data</Typography>
              <TableContainer>
                <Table size="small">
                  <TableBody>
                    {fieldLabels.map(([label, key]) => (
                      <TableRow key={key}>
                        <TableCell sx={{ fontWeight: 600 }}>{label}</TableCell>
                        <TableCell>{lc.extractedFields?.[key] ?? '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Documents ({documents.length})</Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Type</TableCell>
                      <TableCell>File</TableCell>
                      <TableCell>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {documents.map((doc) => (
                      <TableRow key={doc._id}>
                        <TableCell>{DOCUMENT_TYPES.find((d) => d.value === doc.documentType)?.label}</TableCell>
                        <TableCell>{doc.originalName}</TableCell>
                        <TableCell><Chip label={doc.status} size="small" /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        {validation && (
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                  <Typography variant="h6">Validation Results</Typography>
                  <Chip
                    label={validation.isValid ? 'COMPLIANT' : `${validation.discrepancies.length} DISCREPANCIES`}
                    color={validation.isValid ? 'success' : 'error'}
                  />
                </Box>

                {validation.discrepancies.length > 0 ? (
                  <TableContainer>
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableCell>Type</TableCell>
                          <TableCell>Severity</TableCell>
                          <TableCell>Message</TableCell>
                          <TableCell>Expected</TableCell>
                          <TableCell>Actual</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {validation.discrepancies.map((d, i) => (
                          <TableRow key={i}>
                            <TableCell>{d.type.replace(/_/g, ' ')}</TableCell>
                            <TableCell><SeverityChip severity={d.severity} /></TableCell>
                            <TableCell>{d.message}</TableCell>
                            <TableCell>{String(d.expected ?? '—')}</TableCell>
                            <TableCell>{String(d.actual ?? '—')}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                ) : (
                  <Alert severity="success">All documents comply with LC terms.</Alert>
                )}

                {validation.aiExplanations && (
                  <>
                    <Divider sx={{ my: 3 }} />
                    <Typography variant="subtitle1" fontWeight={600} gutterBottom>Banker Observation</Typography>
                    <Typography variant="body2" paragraph>{validation.aiExplanations.bankerObservation}</Typography>
                    <Typography variant="subtitle1" fontWeight={600} gutterBottom>Customer Summary</Typography>
                    <Typography variant="body2">{validation.aiExplanations.customerSummary}</Typography>
                  </>
                )}
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>
    </Box>
  );
}
