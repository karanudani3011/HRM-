import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FileText, UploadCloud, Download, ExternalLink, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import './AdminMouManager.css';

const BUCKET = 'mou-documents';
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const PORTALS = [
  { type: 'doctor', label: 'Doctor MOU' },
  { type: 'hr', label: 'HR MOU' },
  { type: 'hospital', label: 'Hospital MOU' },
  { type: 'partner', label: 'HRM Partner MOU' }
];

const formatBytes = (size = 0) => {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
};

const formatDate = (value) => value
  ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
  : '—';

const sanitizeFileName = (name) => name
  .replace(/\.pdf$/i, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '_')
  .replace(/^_+|_+$/g, '') || 'mou';

const getDownloadUrl = (url, fileName) => {
  try {
    const downloadUrl = new URL(url);
    downloadUrl.searchParams.set('download', fileName);
    return downloadUrl.toString();
  } catch {
    return url;
  }
};

const AdminMouManager = () => {
  const { portalType } = useParams();
  const navigate = useNavigate();
  const selectedPortal = PORTALS.find((portal) => portal.type === portalType);
  const [documents, setDocuments] = useState([]);
  const [currentDocument, setCurrentDocument] = useState(null);
  const [title, setTitle] = useState('');
  const [version, setVersion] = useState('');
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);
  const toastTimer = useRef(null);

  const portalLabel = selectedPortal?.label || '';

  const showToast = (type, message) => {
    setToast({ type, message });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4500);
  };

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (portalType && !selectedPortal) throw new Error('Unknown MOU portal.');
      const { data, error: queryError } = await supabase
        .from('mou_documents')
        .select('id,portal_type,title,version,file_name,file_path,file_url,file_size,mime_type,uploaded_by,created_at,updated_at')
        .order('updated_at', { ascending: false });
      if (queryError) throw queryError;
      const rows = data || [];
      setDocuments(rows);
      setCurrentDocument(selectedPortal ? rows.find((row) => row.portal_type === portalType) || null : null);
    } catch (queryError) {
      setError(queryError?.message || 'Could not load MOU documents.');
      setDocuments([]);
      setCurrentDocument(null);
    } finally {
      setLoading(false);
    }
  }, [portalType, selectedPortal]);

  useEffect(() => {
    if (localStorage.getItem('adminAuth') !== 'true') {
      navigate('/admin/login', { replace: true });
      return;
    }
    if (localStorage.getItem('adminUsername') !== 'admin') {
      navigate('/admin/dashboard', { replace: true });
      return;
    }
    const loadTimer = window.setTimeout(loadDocuments, 0);
    return () => window.clearTimeout(loadTimer);
  }, [loadDocuments, navigate]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const acceptFile = (candidate) => {
    if (!candidate) return;
    if (candidate.type !== 'application/pdf' || !candidate.name.toLowerCase().endsWith('.pdf')) {
      setFile(null);
      showToast('error', 'Choose a PDF file to upload.');
      return;
    }
    if (candidate.size > MAX_FILE_SIZE) {
      setFile(null);
      showToast('error', 'The PDF must be 10 MB or smaller.');
      return;
    }
    setFile(candidate);
    setToast(null);
  };

  const handleUpload = async (event) => {
    event.preventDefault();
    if (!selectedPortal) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      showToast('error', 'Enter a title for this MOU.');
      return;
    }
    if (!file) {
      showToast('error', 'Choose a PDF file to upload.');
      return;
    }
    if (currentDocument && !window.confirm('This will delete the old MOU and users will immediately see the new one. Continue?')) return;

    setUploading(true);
    setToast(null);
    let newFilePath = '';
    try {
      // Read the latest row first so replacement always remembers its current storage path.
      const { data: existing, error: existingError } = await supabase
        .from('mou_documents')
        .select('file_path')
        .eq('portal_type', portalType)
        .maybeSingle();
      if (existingError) throw existingError;

      const safeName = sanitizeFileName(file.name);
      newFilePath = `${portalType}/${Date.now()}_${safeName}.pdf`;
      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(newFilePath, file, { contentType: 'application/pdf', upsert: false });
      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage.from(BUCKET).getPublicUrl(newFilePath);
      const fileUrl = publicUrlData?.publicUrl;
      if (!fileUrl) throw new Error('Could not create a public URL for the uploaded PDF.');

      let uploadedBy = localStorage.getItem('adminUserId') || localStorage.getItem('adminUsername') || 'admin';
      try {
        const authResult = await supabase.auth?.getUser?.();
        uploadedBy = authResult?.data?.user?.id || uploadedBy;
      } catch (identityError) {
        console.warn('Could not read the Supabase admin identity; using the current admin account identifier.', identityError);
      }

      const now = new Date().toISOString();
      const { error: upsertError } = await supabase
        .from('mou_documents')
        .upsert({
          portal_type: portalType,
          title: cleanTitle,
          version: version.trim() || null,
          file_name: file.name,
          file_path: newFilePath,
          file_url: fileUrl,
          file_size: file.size,
          mime_type: 'application/pdf',
          uploaded_by: uploadedBy,
          updated_at: now
        }, { onConflict: 'portal_type' });

      if (upsertError) {
        const { error: rollbackError } = await supabase.storage.from(BUCKET).remove([newFilePath]);
        if (rollbackError) console.error('MOU upload rollback failed:', rollbackError);
        newFilePath = '';
        throw upsertError;
      }

      if (existing?.file_path && existing.file_path !== newFilePath) {
        const { error: cleanupError } = await supabase.storage.from(BUCKET).remove([existing.file_path]);
        if (cleanupError) console.warn('Could not remove the previous MOU file:', cleanupError);
      }

      setTitle('');
      setVersion('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadDocuments();
      showToast('success', `${portalLabel} uploaded successfully.`);
    } catch (uploadError) {
      if (newFilePath) {
        try {
          const { error: rollbackError } = await supabase.storage.from(BUCKET).remove([newFilePath]);
          if (rollbackError) console.error('MOU upload cleanup failed:', rollbackError);
        } catch (rollbackError) {
          console.error('MOU upload cleanup failed:', rollbackError);
        }
      }
      console.error('MOU upload failed:', uploadError);
      showToast('error', uploadError?.message || 'The MOU could not be uploaded. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!currentDocument) return;
    if (!window.confirm(`Delete the current ${portalLabel}? Users will no longer see it.`)) return;

    setDeleting(true);
    setToast(null);
    try {
      const { error: rowError } = await supabase
        .from('mou_documents')
        .delete()
        .eq('portal_type', portalType);
      if (rowError) throw rowError;

      let storageCleanupFailed = false;
      if (currentDocument.file_path) {
        const { error: storageError } = await supabase.storage.from(BUCKET).remove([currentDocument.file_path]);
        if (storageError) {
          storageCleanupFailed = true;
          console.error('MOU row was deleted, but the storage file cleanup failed:', storageError);
        }
      }

      await loadDocuments();
      showToast(storageCleanupFailed ? 'error' : 'success', storageCleanupFailed
        ? 'The MOU record was deleted, but its storage file could not be removed.'
        : `${portalLabel} deleted.`);
    } catch (deleteError) {
      console.error('MOU deletion failed:', deleteError);
      showToast('error', deleteError?.message || 'The MOU could not be deleted.');
    } finally {
      setDeleting(false);
    }
  };

  if (localStorage.getItem('adminUsername') !== 'admin') return null;

  if (loading) return <div className="admin-mou-loading" role="status">Loading MOU documents…</div>;

  if (error) return <div className="admin-mou-error" role="alert">{error}</div>;

  if (!selectedPortal) {
    return (
      <section className="admin-mou-manager">
        <div className="admin-mou-page-heading"><p>DOCUMENT LIBRARY</p><h2>MOU Management</h2></div>
        <div className="admin-mou-overview-grid">
          {PORTALS.map((portal) => {
            const document = documents.find((item) => item.portal_type === portal.type);
            return (
              <article className="admin-mou-overview-card" key={portal.type}>
                <FileText size={24} />
                <h3>{portal.label}</h3>
                <p>{document ? `Current: ${document.version || 'Unversioned'}` : 'No MOU uploaded yet'}</p>
                <Link to={`/admin/mou/${portal.type}`} className="admin-mou-primary-link">{document ? 'Manage MOU' : 'Upload MOU'}</Link>
              </article>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className="admin-mou-manager">
      {toast && <div className={`admin-mou-toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>{toast.message}</div>}
      <div className="admin-mou-page-heading"><p>DOCUMENT LIBRARY / {portalType.toUpperCase()}</p><h2>{portalLabel}</h2></div>

      <section className="admin-mou-panel">
        <div className="admin-mou-panel-heading"><h3>Current MOU</h3></div>
        {currentDocument ? (
          <div className="admin-mou-current-card">
            <div className="admin-mou-document-icon"><FileText size={24} /></div>
            <div className="admin-mou-document-info">
              <h4>{currentDocument.title}</h4>
              <p>{currentDocument.version ? `Version ${currentDocument.version} · ` : ''}{currentDocument.file_name}</p>
              <small>{formatBytes(currentDocument.file_size)} · Last updated {formatDate(currentDocument.updated_at)}</small>
            </div>
            <div className="admin-mou-actions">
              <a href={currentDocument.file_url} target="_blank" rel="noopener noreferrer" className="admin-mou-secondary-button"><ExternalLink size={16} /> View PDF</a>
              <a href={getDownloadUrl(currentDocument.file_url, currentDocument.file_name)} className="admin-mou-secondary-button"><Download size={16} /> Download</a>
              <button type="button" onClick={handleDelete} disabled={deleting} className="admin-mou-delete-button"><Trash2 size={16} /> {deleting ? 'Deleting…' : 'Delete MOU'}</button>
            </div>
          </div>
        ) : <p className="admin-mou-empty-state">No MOU uploaded yet</p>}
      </section>

      <section className="admin-mou-panel">
        <div className="admin-mou-panel-heading"><h3>{currentDocument ? 'Replace MOU' : 'Upload MOU'}</h3><p>PDF only · Maximum size 10 MB</p></div>
        <form className="admin-mou-form" onSubmit={handleUpload}>
          <label>Title <span>*</span><input value={title} onChange={(event) => setTitle(event.target.value)} required placeholder="e.g. HRM Hospital Partnership MOU" /></label>
          <label>Version <small>(optional)</small><input value={version} onChange={(event) => setVersion(event.target.value)} placeholder="e.g. v7.0" /></label>
          <div
            className={`admin-mou-dropzone ${dragging ? 'dragging' : ''} ${file ? 'has-file' : ''}`}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); acceptFile(event.dataTransfer.files[0]); }}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click(); }}
            role="button"
            tabIndex={0}
          >
            <input ref={fileInputRef} type="file" accept="application/pdf,.pdf" hidden onChange={(event) => acceptFile(event.target.files[0])} />
            <UploadCloud size={28} />
            {file ? <strong>{file.name} · {formatBytes(file.size)}</strong> : <><strong>Drop a PDF here or browse</strong><span>PDF files up to 10 MB</span></>}
          </div>
          <button type="submit" className="admin-mou-primary-button" disabled={uploading}>
            {uploading ? 'Uploading… Please wait' : currentDocument ? 'Upload and Replace MOU' : 'Upload MOU'}
          </button>
          {uploading && <div className="admin-mou-progress" role="status"><span />Uploading and updating the portal document…</div>}
        </form>
      </section>
    </section>
  );
};

export default AdminMouManager;
