import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, Send, Settings, Shield, X } from 'lucide-react';
import { useApp } from '../../controllers/AppController';
import {
  fetchSmtpConfigApi,
  saveSmtpConfigApi,
  testSmtpConfigApi,
} from '../../controllers/workspaceApiClient';

export const AdminSmtpModal: React.FC = () => {
  const { isAdmin, adminSettingsOpen, setAdminSettingsOpen } = useApp();

  const [host, setHost] = useState('smtp.gmail.com');
  const [portInput, setPortInput] = useState('587');
  const [secure, setSecure] = useState(false);
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [hasPassword, setHasPassword] = useState(false);
  const [fromEmail, setFromEmail] = useState('noreply@lexiband.local');
  const [fromName, setFromName] = useState('LexiBand IELTS Platform');
  const [source, setSource] = useState<string>('env');
  const [testRecipient, setTestRecipient] = useState('');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!adminSettingsOpen || !isAdmin) return;
    setLoading(true);
    setStatusMsg(null);
    void fetchSmtpConfigApi().then((res) => {
      setLoading(false);
      if (res.status === 'ok' && res.config) {
        setHost(res.config.host || '');
        setPortInput(String(res.config.port || 587));
        setSecure(Boolean(res.config.secure));
        setUser(res.config.user || '');
        setHasPassword(Boolean(res.config.hasPassword));
        setFromEmail(res.config.fromEmail || 'noreply@lexiband.local');
        setFromName(res.config.fromName || 'LexiBand IELTS Platform');
        setSource(res.config.source || 'env');
        setPass('');
      } else {
        setStatusMsg({ kind: 'error', text: res.message || 'Could not load SMTP config.' });
      }
    });
  }, [adminSettingsOpen, isAdmin]);

  if (!adminSettingsOpen || !isAdmin) return null;

  const parsePort = () => {
    const n = Number(portInput.trim());
    return Number.isInteger(n) && n >= 1 && n <= 65535 ? n : null;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const port = parsePort();
    if (!port) {
      setStatusMsg({ kind: 'error', text: 'SMTP port must be a whole number between 1 and 65535.' });
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    const res = await saveSmtpConfigApi({
      host: host.trim(),
      port,
      secure,
      user: user.trim(),
      ...(pass.trim() ? { pass: pass.trim() } : {}),
      fromEmail: fromEmail.trim(),
      fromName: fromName.trim(),
    });
    setSaving(false);
    if (res.status === 'ok' && res.config) {
      setHasPassword(res.config.hasPassword);
      setSource(res.config.source || 'mongodb');
      setPass('');
      setStatusMsg({ kind: 'ok', text: 'SMTP configuration saved to MongoDB.' });
    } else {
      setStatusMsg({ kind: 'error', text: res.message || 'Unable to save SMTP configuration.' });
    }
  };

  const handleTest = async () => {
    const port = parsePort();
    if (!port) {
      setStatusMsg({ kind: 'error', text: 'SMTP port must be a whole number between 1 and 65535.' });
      return;
    }
    setTesting(true);
    setStatusMsg(null);
    const res = await testSmtpConfigApi({
      host: host.trim(),
      port,
      secure,
      user: user.trim(),
      ...(pass.trim() ? { pass: pass.trim() } : {}),
      fromEmail: fromEmail.trim(),
      fromName: fromName.trim(),
      ...(testRecipient.trim() ? { testRecipient: testRecipient.trim() } : {}),
    });
    setTesting(false);
    setStatusMsg({
      kind: res.status === 'ok' ? 'ok' : 'error',
      text: res.message || (res.status === 'ok' ? 'SMTP verified.' : 'SMTP verification failed.'),
    });
  };

  return (
    <div className="lb-modal-backdrop" onClick={() => setAdminSettingsOpen(false)}>
      <div className="lb-modal" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="lb-modal-close"
          onClick={() => setAdminSettingsOpen(false)}
          aria-label="Close Admin Settings"
        >
          <X size={18} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <Settings size={16} color="var(--lb-red)" />
          <p className="lb-eyebrow" style={{ margin: 0 }}>Admin Panel · SMTP Settings</p>
          <span
            style={{
              marginLeft: 'auto',
              fontSize: '0.72rem',
              fontWeight: 800,
              padding: '3px 9px',
              borderRadius: 999,
              background: 'var(--lb-surface)',
              color: 'var(--lb-muted)',
            }}
          >
            Source: {source.toUpperCase()}
          </span>
        </div>

        <h3 style={{ margin: '0 0 6px', color: 'var(--lb-ink)' }}>Email &amp; SMTP Server Configuration</h3>
        <p style={{ margin: '0 0 18px', fontSize: '0.86rem', color: 'var(--lb-muted)' }}>
          Configure outbound mail delivery stored in MongoDB (overriding `.env` defaults when saved).
        </p>

        {loading ? (
          <p style={{ color: 'var(--lb-muted)', fontSize: '0.9rem' }}>Loading SMTP configuration...</p>
        ) : (
          <form onSubmit={handleSave} style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
              <label style={{ display: 'grid', gap: 5, fontSize: '0.84rem', fontWeight: 700 }}>
                SMTP Host
                <input
                  type="text"
                  required
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  placeholder="smtp.gmail.com"
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>

              <label style={{ display: 'grid', gap: 5, fontSize: '0.84rem', fontWeight: 700 }}>
                Port
                <input
                  type="number"
                  required
                  min={1}
                  max={65535}
                  value={portInput}
                  onChange={(e) => setPortInput(e.target.value)}
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', fontWeight: 700 }}>
              <input
                type="checkbox"
                checked={secure}
                onChange={(e) => setSecure(e.target.checked)}
              />
              Use Implicit SSL/TLS (usually enabled on port 465; disabled for STARTTLS 587)
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <label style={{ display: 'grid', gap: 5, fontSize: '0.84rem', fontWeight: 700 }}>
                SMTP Username
                <input
                  type="text"
                  value={user}
                  onChange={(e) => setUser(e.target.value)}
                  placeholder="you@gmail.com"
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>

              <label style={{ display: 'grid', gap: 5, fontSize: '0.84rem', fontWeight: 700 }}>
                SMTP Password / App Password
                <input
                  type="password"
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                  placeholder={hasPassword ? 'Saved (leave blank to keep)' : 'Enter SMTP password'}
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <label style={{ display: 'grid', gap: 5, fontSize: '0.84rem', fontWeight: 700 }}>
                From Name
                <input
                  type="text"
                  value={fromName}
                  onChange={(e) => setFromName(e.target.value)}
                  placeholder="LexiBand IELTS Platform"
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>

              <label style={{ display: 'grid', gap: 5, fontSize: '0.84rem', fontWeight: 700 }}>
                From Email
                <input
                  type="email"
                  value={fromEmail}
                  onChange={(e) => setFromEmail(e.target.value)}
                  placeholder="noreply@lexiband.local"
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>
            </div>

            <div style={{ padding: 12, borderRadius: 12, background: 'var(--lb-surface)', display: 'grid', gap: 8 }}>
              <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                Optional Test Email Recipient (leave blank to test handshake only)
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="email"
                    value={testRecipient}
                    onChange={(e) => setTestRecipient(e.target.value)}
                    placeholder="admin@example.com"
                    style={{ flex: 1, padding: '8px 10px', borderRadius: 9, border: '1px solid #cbd5e1', background: '#fff' }}
                  />
                  <button
                    type="button"
                    className="lb-btn lb-btn-light"
                    style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                    onClick={() => void handleTest()}
                    disabled={testing}
                  >
                    <Send size={14} /> {testing ? 'Testing...' : 'Verify SMTP'}
                  </button>
                </div>
              </label>
            </div>

            {statusMsg && (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 10,
                  fontSize: '0.84rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  background: statusMsg.kind === 'ok' ? 'var(--lb-green-wash)' : 'var(--lb-red-wash)',
                  color: statusMsg.kind === 'ok' ? 'var(--lb-green-accent)' : 'var(--lb-red-accent)',
                }}
              >
                {statusMsg.kind === 'ok' ? <CheckCircle2 size={15} /> : <Mail size={15} />}
                <span>{statusMsg.text}</span>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.76rem', color: 'var(--lb-muted)' }}>
                <Shield size={13} /> Protected by Admin RBAC
              </span>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="lb-btn lb-btn-light" onClick={() => setAdminSettingsOpen(false)}>
                  Close
                </button>
                <button type="submit" className="lb-btn" disabled={saving}>
                  {saving ? 'Saving...' : 'Save SMTP Settings'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
