'use client';

import { ThemeProvider, createTheme } from '@mui/material/styles';
import { useTheme } from 'next-themes';
import { useEffect } from 'react';

export function MUIThemeProvider({ children }: { children: React.ReactNode }) {
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'system';
    setTheme(savedTheme);
  }, [setTheme]);

  const muiTheme = createTheme({
    palette: {
      mode: theme === 'light' ? 'light' : theme === 'dark' ? 'dark' : 'light', // Default to light if system
    },
  });

  return <ThemeProvider theme={muiTheme}>{children}</ThemeProvider>;
}