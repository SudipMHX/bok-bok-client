import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';

vi.mock('../services/api', () => ({
  getRoomById: vi.fn(),
  getMessages: vi.fn(),
}));

vi.mock('socket.io-client', () => ({
  io: vi.fn(() => ({
    on: vi.fn(),
    emit: vi.fn(),
    disconnect: vi.fn(),
  })),
}));

import { getRoomById, getMessages } from '../services/api';
import BokBokRoom from '../pages/BokBokRoom';
import Home from '../pages/Home';
import Footer from '../components/Footer';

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
});
