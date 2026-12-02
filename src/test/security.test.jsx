import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';

vi.mock('../services/api', () => ({
  AUTH_TOKEN_KEY: 'bokbok_auth_token',
  REFRESH_TOKEN_KEY: 'bokbok_refresh_token',
  GUEST_TOKEN_KEY: 'bokbok_guest_token',
  AUTH_USER_KEY: 'bokbok_auth_user',
  getRoomById: vi.fn(),
  getMessages: vi.fn(),
  verifyRoomAccess: vi.fn(),
  toggleRoomLock: vi.fn(),
  createOneTimeInvite: vi.fn(),
  burnRoomNow: vi.fn(),
  getStoredAuthToken: vi.fn(() => localStorage.getItem('bokbok_auth_token') || ''),
  getStoredRefreshToken: vi.fn(() => localStorage.getItem('bokbok_refresh_token') || ''),
  getStoredGuestToken: vi.fn(() => sessionStorage.getItem('bokbok_guest_token') || ''),
  signOutUser: vi.fn(() => Promise.resolve()),
  refreshAuthSession: vi.fn(),
  issueGuestToken: vi.fn(() => Promise.resolve({ data: { data: { token: 'guest.jwt.tok' } } })),
  getAuthMe: vi.fn(() => Promise.resolve({ data: { data: {} } })),
}));

vi.mock('socket.io-client', () => ({
  io: vi.fn(() => ({
    on: vi.fn(),
    emit: vi.fn(),
    disconnect: vi.fn(),
  })),
}));

import { getRoomById, getMessages } from '../services/api';
import { AuthProvider } from '../context/AuthContext';
import BokBokRoom from '../pages/BokBokRoom';
import Home from '../pages/Home';
import Footer from '../components/Footer';
import {
  decryptMessage,
  encryptMessage,
  extractKeyFromHash,
  generateE2eeKey,
} from '../utils/e2ee';
import { generateMysteryAlias, wipeAllLocalBokBokTraces } from '../utils/identity';

function renderWithProviders(ui, { route = '/' } = {}) {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </HelmetProvider>
  );
}

describe('BokBok Frontend Security Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders XSS payloads safely as text without executing or injecting HTML', async () => {
    const xssPayload = '<script>window.__xss=1</script><img src=x onerror="window.__xss=2">';
    localStorage.setItem('bokbok_name_room123', 'Alice');

    getRoomById.mockResolvedValue({
      data: {
        data: {
          roomId: 'room123',
          roomName: 'Security Room',
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
          totalJoined: 1,
        },
      },
    });

    getMessages.mockResolvedValue({
      data: {
        data: {
          messages: [
            {
              roomId: 'room123',
              senderName: 'Mallory',
              text: xssPayload,
              createdAt: new Date().toISOString(),
            },
          ],
          pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
        },
      },
    });

    const { container } = renderWithProviders(
      <Routes>
        <Route path="/room/:id" element={<BokBokRoom />} />
      </Routes>,
      { route: '/room/room123' }
    );

    await waitFor(() => {
      expect(screen.getByText(xssPayload)).toBeInTheDocument();
    });

    expect(container.querySelectorAll('script')).toHaveLength(0);
    expect(container.querySelectorAll('img')).toHaveLength(0);
    expect(window.__xss).toBeUndefined();
  });

  it('displays NotFound view and refuses room entry when backend returns 404', async () => {
    localStorage.setItem('bokbok_name_badroom', 'Alice');
    getRoomById.mockRejectedValue({ response: { status: 404 } });

    renderWithProviders(
      <Routes>
        <Route path="/room/:id" element={<BokBokRoom />} />
      </Routes>,
      { route: '/room/badroom' }
    );

    await waitFor(() => {
      expect(screen.getByText('Room Not Found')).toBeInTheDocument();
    });
    expect(screen.queryByLabelText('Message input')).not.toBeInTheDocument();
  });

  it('disables composer and shows expired alert when room expires', async () => {
    localStorage.setItem('bokbok_name_exp123', 'Alice');
    getRoomById.mockResolvedValue({
      data: {
        data: {
          roomId: 'exp123',
          roomName: 'Old Room',
          expiresAt: new Date(Date.now() - 5000).toISOString(),
          totalJoined: 1,
        },
      },
    });
    getMessages.mockResolvedValue({ data: { data: { messages: [] } } });

    renderWithProviders(
      <Routes>
        <Route path="/room/:id" element={<BokBokRoom />} />
      </Routes>,
      { route: '/room/exp123' }
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/expired/i);
    });
    expect(screen.getByLabelText('Message input')).toBeDisabled();
    expect(screen.getByLabelText('Send message')).toBeDisabled();
  });

  it('does not make misleading end-to-end encryption claims on Home page', () => {
    renderWithProviders(<Home />);
    expect(screen.queryByText(/end-to-end encryption/i)).not.toBeInTheDocument();
  });

  it('secures external target=_blank links in Footer with noopener noreferrer', () => {
    const { container } = renderWithProviders(<Footer />);
    const blankLinks = container.querySelectorAll('a[target="_blank"]');
    expect(blankLinks.length).toBeGreaterThan(0);
    for (const link of blankLinks) {
      const rel = link.getAttribute('rel') || '';
      expect(rel).toContain('noopener');
      expect(rel).toContain('noreferrer');
    }
  });

  it('encrypts and decrypts E2EE payloads via Web Crypto and rejects wrong keys', async () => {
    const key = generateE2eeKey();
    const otherKey = generateE2eeKey();
    expect(extractKeyFromHash(`#k=${key}`)).toBe(key);

    const { ciphertext, iv } = await encryptMessage('Top secret BokBok note', key);
    expect(ciphertext).not.toContain('Top secret');

    const good = await decryptMessage(ciphertext, iv, key);
    expect(good).toEqual({ ok: true, text: 'Top secret BokBok note' });

    const bad = await decryptMessage(ciphertext, iv, otherKey);
    expect(bad.ok).toBe(false);
  });

  it('generates valid mystery aliases and wipes all local BokBok traces on panic wipe', () => {
    const alias = generateMysteryAlias();
    expect(alias.length).toBeGreaterThan(2);
    expect(alias.length).toBeLessThanOrEqual(30);

    localStorage.setItem('bokbok_name_r1', 'Alice');
    localStorage.setItem('bokbok_joined_rooms', '[]');
    sessionStorage.setItem('bokbok_pid_r1', 'abc123');
    sessionStorage.setItem('bokbok_admin_r1', 'secret');
    localStorage.setItem('unrelated_key', 'keep');

    wipeAllLocalBokBokTraces();

    expect(localStorage.getItem('bokbok_name_r1')).toBeNull();
    expect(localStorage.getItem('bokbok_joined_rooms')).toBeNull();
    expect(sessionStorage.getItem('bokbok_pid_r1')).toBeNull();
    expect(sessionStorage.getItem('bokbok_admin_r1')).toBeNull();
    expect(localStorage.getItem('unrelated_key')).toBe('keep');
  });

  it('blocks message history and shows passcode gate for passcode-protected rooms', async () => {
    localStorage.setItem('bokbok_name_pass123', 'Alice');
    getRoomById.mockResolvedValue({
      data: {
        data: {
          roomId: 'pass123',
          roomName: 'Vault Room',
          hasPasscode: true,
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        },
      },
    });

    renderWithProviders(
      <Routes>
        <Route path="/room/:id" element={<BokBokRoom />} />
      </Routes>,
      { route: '/room/pass123' }
    );

    await waitFor(() => {
      expect(screen.getByText('Passcode Protected')).toBeInTheDocument();
    });
    expect(screen.getByLabelText('Room passcode')).toBeInTheDocument();
    expect(getMessages).not.toHaveBeenCalled();
  });

  it('opens Privacy Dashboard and clears traces via Panic Wipe button', async () => {
    localStorage.setItem('bokbok_name_priv123', 'Alice');
    getRoomById.mockResolvedValue({
      data: {
        data: {
          roomId: 'priv123',
          roomName: 'Privacy Room',
          isE2EE: false,
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        },
      },
    });
    getMessages.mockResolvedValue({ data: { data: { messages: [] } } });

    renderWithProviders(
      <Routes>
        <Route path="/" element={<div>Home Landing</div>} />
        <Route path="/room/:id" element={<BokBokRoom />} />
      </Routes>,
      { route: '/room/priv123' }
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Privacy dashboard')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText('Privacy dashboard'));
    expect(screen.getByText('Privacy & Ephemerality')).toBeInTheDocument();

    fireEvent.click(screen.getByText(/Panic Wipe Local Traces/i));
    expect(localStorage.getItem('bokbok_name_priv123')).toBeNull();
    await waitFor(() => {
      expect(screen.getByText('Home Landing')).toBeInTheDocument();
    });
  });

  it('skips room name prompt automatically when signed in', async () => {
    localStorage.setItem('bokbok_auth_token', 'signed_tok');
    localStorage.setItem(
      'bokbok_auth_user',
      JSON.stringify({ id: 'u1', username: 'SignedInOtter', email: 's@example.com' })
    );

    getRoomById.mockResolvedValue({
      data: {
        data: {
          roomId: 'direct123',
          roomName: 'Signed-In Room',
          isE2EE: false,
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        },
      },
    });
    getMessages.mockResolvedValue({ data: { data: { messages: [] } } });

    render(
      <HelmetProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/room/direct123']}>
            <Routes>
              <Route path="/room/:id" element={<BokBokRoom />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </HelmetProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('SignedInOtter')).toBeInTheDocument();
    });
    expect(screen.queryByText(/What's your name\?/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Shuffle/i })).toBeNull();
  });
});
