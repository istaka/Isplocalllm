import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, Typography, TextField, Button, Alert,
  FormControl, InputLabel, Select, MenuItem, List, ListItem, ListItemText,
  ListItemIcon, IconButton, LinearProgress,
} from '@mui/material';
import { CloudUpload, Delete, Description } from '@mui/icons-material';
import { lcApi } from '../api/services';
import { DOCUMENT_TYPES, DocumentType } from '../types';

interface PendingUpload {
  file: File;
  documentType: DocumentType;
}

export default function UploadPage() {
  const [referenceNumber, setReferenceNumber] = useState('');
  const [description, setDescription] = useState('');
  const [uploads, setUploads] = useState<PendingUpload[]>([]);
  const [selectedType, setSelectedType] = useState<DocumentType>('letter_of_credit');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploads((prev) => [...prev, { file, documentType: selectedType }]);
    }
    e.target.value = '';
  };

  const removeUpload = (index: number) => {
    setUploads((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!referenceNumber.trim()) { setError('Reference number is required'); return; }
    if (uploads.length === 0) { setError('Upload at least one document'); return; }

    setLoading(true);
    setError('');
    try {
      const { data } = await lcApi.create({ referenceNumber, description });
      const lcId = data.lc._id;

      for (const upload of uploads) {
        await lcApi.uploadDocument(lcId, upload.file, upload.documentType);
      }

      await lcApi.process(lcId);
      navigate(`/lc/${lcId}`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg || 'Failed to create LC case');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Upload Documents</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Create a new LC case and upload trade finance documents for validation.
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading && <LinearProgress sx={{ mb: 2 }} />}

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>LC Case Details</Typography>
          <TextField
            fullWidth label="Reference Number" value={referenceNumber}
            onChange={(e) => setReferenceNumber(e.target.value)}
            placeholder="LC-2026-001" margin="normal" required
          />
          <TextField
            fullWidth label="Description" value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Export shipment to Rotterdam" margin="normal" multiline rows={2}
          />
        </CardContent>
      </Card>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>Add Documents</Typography>
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', mb: 2 }}>
            <FormControl sx={{ minWidth: 250 }}>
              <InputLabel>Document Type</InputLabel>
              <Select value={selectedType} label="Document Type" onChange={(e) => setSelectedType(e.target.value as DocumentType)}>
                {DOCUMENT_TYPES.map((dt) => (
                  <MenuItem key={dt.value} value={dt.value}>{dt.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button variant="outlined" component="label" startIcon={<CloudUpload />}>
              Select File
              <input type="file" hidden accept=".pdf,.png,.jpg,.jpeg,.tiff" onChange={handleFileSelect} />
            </Button>
          </Box>

          {uploads.length > 0 && (
            <List>
              {uploads.map((u, i) => (
                <ListItem key={i} secondaryAction={
                  <IconButton edge="end" onClick={() => removeUpload(i)}><Delete /></IconButton>
                }>
                  <ListItemIcon><Description /></ListItemIcon>
                  <ListItemText
                    primary={u.file.name}
                    secondary={DOCUMENT_TYPES.find((d) => d.value === u.documentType)?.label}
                  />
                </ListItem>
              ))}
            </List>
          )}
        </CardContent>
      </Card>

      <Button
        variant="contained" size="large" onClick={handleSubmit}
        disabled={loading || !referenceNumber || uploads.length === 0}
      >
        Create Case & Start Processing
      </Button>
    </Box>
  );
}
