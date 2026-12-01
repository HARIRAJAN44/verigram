import { useState } from 'react';
import { KeyRound, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { api } from '../api';
import { DeepGuardConfigData, DeepGuardStats } from '../types';

interface Props {
  config: DeepGuardConfigData | null;
  stats: DeepGuardStats | null;
  isAuthenticated: boolean;
  onClose: () => void;
  onUpdated: () => Promise<void>;
}

export function DeepGuardModal({
  config,
  stats,
  isAuthenticated,
  onClose,
  onUpdated,
}: Props) {
  const [apiUrl, setApiUrl] = useState(config?.api_url || 'http://localhost:8000');
  const [apiKey, setApiKey] = useState('');
  const [isEnabled, setIsEnabled] = useState(config?.is_enabled ?? true);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleTest = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await api.testDeepGuard({ api_url: apiUrl, api_key: apiKey });
      setStatusMsg({
        type: res.reachable && res.key_format_valid ? 'success' : 'error',
        text: res.message,
      });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      const payload: { api_url: string; api_key?: string; is_enabled: boolean } = {
        api_url: apiUrl,
        is_enabled: isEnabled,
      };
      if (apiKey.trim()) {
        payload.api_key = apiKey.trim();
      }
      const res = await api.saveDeepGuardConfig(payload);
      setStatusMsg({ type: 'success', text: res.message });
      setApiKey('');
      await onUpdated();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleRescan = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await api.rescanUnverified();
      setStatusMsg({
        type: 'success',
        text: `Scanned ${res.scanned} post(s); flagged ${res.flagged} as AI-generated/manipulated.`,
      });
      await onUpdated();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={20} color="#818cf8" />
            <h2 style={{ fontSize: '1.1rem' }}>DeepGuard API Integration</h2>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="alert alert-info">
          Paste the API key (<code>dg_...</code>) generated in your <strong>DeepGuard</strong> dashboard.
          Every image uploaded to VeriGram is sent to{' '}
          <code>{apiUrl.replace(/\/$/, '')}/api/v1/analyze/image</code> and publicly flagged if AI-generated.
        </div>

        {statusMsg && <div className={`alert alert-${statusMsg.type}`}>{statusMsg.text}</div>}

        {!isAuthenticated && (
          <div className="alert alert-error">
            Sign in first to save or test the DeepGuard API key.
          </div>
        )}

        <form onSubmit={handleSave}>
          <div className="form-group">
            <label>DeepGuard Server URL</label>
            <input
              type="url"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              placeholder="http://localhost:8000"
              required
            />
          </div>

          <div className="form-group">
            <label>
              DeepGuard API Key{' '}
              {config?.has_api_key && (
                <span style={{ color: '#34d399' }}>
                  (Current: {config.masked_api_key})
                </span>
              )}
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                config?.has_api_key
                  ? 'Leave blank to keep existing key, or paste new dg_... key'
                  : 'Paste your dg_... API key here'
              }
            />
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '0.88rem',
              marginBottom: 16,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={isEnabled}
              onChange={(e) => setIsEnabled(e.target.checked)}
              style={{ width: 16, height: 16 }}
            />
            Automatically verify all uploaded images with DeepGuard
          </label>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={!isAuthenticated || busy}
              onClick={handleTest}
            >
              <ShieldCheck size={16} />
              Test Connection
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!isAuthenticated || busy}
            >
              Save API Key
            </button>
            {stats && stats.unverified_posts > 0 && (
              <button
                type="button"
                className="btn btn-ghost"
                disabled={!isAuthenticated || busy}
                onClick={handleRescan}
              >
                <RefreshCw size={15} />
                Scan Unverified ({stats.unverified_posts})
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

