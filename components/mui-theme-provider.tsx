'use client';

import { ThemeProvider, createTheme } from '@mui/material/styles';
import { useTheme } from 'next-themes';

export function MUIThemeProvider({ children }: { children: React.ReactNode }) {
  const { theme, setTheme } = useTheme();
  setTheme(localStorage.getItem('theme') || 'system');  

  const muiTheme = createTheme({
    palette: {
      mode: theme === 'light' ? 'light' : theme === 'dark' ? 'dark' : 'light', // Default to light if system
    },
  });

  return <ThemeProvider theme={muiTheme}>{children}</ThemeProvider>;
}