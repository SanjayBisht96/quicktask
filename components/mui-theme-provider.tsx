'use client';

import { ThemeProvider, createTheme } from '@mui/material/styles';
import { useTheme } from 'next-themes';

export function MUIThemeProvider({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();

  const muiTheme = createTheme({
    palette: {
      mode: theme === 'dark' ? 'dark' : 'light',
    },
  });

  return <ThemeProvider theme={muiTheme}>{children}</ThemeProvider>;
}