import { useState } from 'react';
import { ImagePlus, Shield, X } from 'lucide-react';
import { api } from '../api';
import { PostItem } from '../types';

interface Props {
  onClose: () => void;
  onCreated: (post: PostItem) => void;
}

export function CreatePostModal({ onClose, onCreated }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [caption, setCaption] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select an image to upload.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const created = await api.createPost(file, caption);
      onCreated(created);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ImagePlus size={20} color="#818cf8" />
            <h2 style={{ fontSize: '1.1rem' }}>Create Post</h2>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="alert alert-info" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Shield size={16} />
          <span>Every uploaded image is automatically verified by DeepGuard AI.</span>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Select Image (JPEG, PNG, WEBP)</label>
            <input type="file" accept="image/*" onChange={handleFileChange} required />
          </div>

          {preview && (
            <div
              style={{
                marginBottom: 14,
                borderRadius: 12,
                overflow: 'hidden',
                border: '1px solid var(--border)',
                maxHeight: 260,
                display: 'flex',
                justifyContent: 'center',
                background: '#05080f',
              }}
            >
              <img src={preview} alt="Preview" style={{ maxHeight: 260, objectFit: 'contain' }} />
            </div>
          )}

          <div className="form-group">
            <label>Caption</label>
            <textarea
              rows={3}
              placeholder="Write a caption..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading || !file}>
              {loading ? 'Verifying with DeepGuard...' : 'Publish & Verify'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

