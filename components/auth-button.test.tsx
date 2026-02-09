import { render, screen, waitFor } from '@testing-library/react'
import { AuthButton } from './auth-button'
import { describe, it, expect, vi } from 'vitest'

// Mock Supabase server client
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(() => ({
    auth: {
      getClaims: vi.fn(() => Promise.resolve({
        data: { claims: { email: 'test@example.com' } },
        error: null
      })),
    },
  })),
}))

describe('AuthButton', () => {
  it('shows user email when authenticated', async () => {
    render(await AuthButton())

    await waitFor(() => {
      expect(screen.getByText('Hey, test@example.com!')).toBeInTheDocument()
    })
  })

  it('shows logout button when authenticated', async () => {
    render(await AuthButton())

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /logout/i })).toBeInTheDocument()
    })
  })
})