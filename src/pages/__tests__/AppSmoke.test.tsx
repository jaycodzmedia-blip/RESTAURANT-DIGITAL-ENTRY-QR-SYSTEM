import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../../App'
import { AuthProvider } from '../../context/AuthContext'

describe('App smoke', () => {
  it('mounts the home route without crashing', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    )
    expect(container).toBeTruthy()
  })

  it('renders the sign-in page', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/signin']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    )
    expect(container.textContent).toContain('Restaurant Intelligence Platform')
  })

  it('renders the sign-up page', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/signup']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    )
    expect(container.textContent).toContain('Create your restaurant account')
  })
})
