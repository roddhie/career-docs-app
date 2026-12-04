import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createTheme, ThemeProvider } from '@mui/material/styles'
import './index.css'
import App from './App.tsx'

const theme = createTheme({
  components: {
    MuiButton: {
      defaultProps: { size: 'small' },
      styleOverrides: {
        sizeSmall: {
          minHeight: 36,
          paddingInline: 12,
          fontSize: '0.875rem',
        },
      },
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <App />
    </ThemeProvider>
  </StrictMode>,
)
