import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { changeLanguage } from '../i18n'
import { RouteErrorBoundary } from '.'

afterEach(async () => {
  cleanup()
  await changeLanguage('en')
})

it.each([
  [404, 'Página no encontrada', 'La página que buscas no existe.'],
  [503, 'Error 503', 'Algo ha salido mal'],
] as const)(
  'localizes a %s route error and its recovery control',
  async (status, title, description) => {
    await changeLanguage('es')
    const router = createMemoryRouter([
      {
        path: '/',
        loader: () => {
          throw new Response(null, {
            status,
            statusText: 'English server error',
          })
        },
        errorElement: <RouteErrorBoundary />,
      },
    ])
    render(<RouterProvider router={router} />)

    expect(
      await screen.findByRole('heading', { name: title })
    ).toBeInTheDocument()
    expect(screen.getByText(description)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Ir al menú' })
    ).toBeInTheDocument()
    expect(screen.queryByText('English server error')).not.toBeInTheDocument()
  }
)
