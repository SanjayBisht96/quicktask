import { DeployButton } from "@/components/deploy-button";
import { EnvVarWarning } from "@/components/env-var-warning";
import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { MUIThemeProvider } from "@/components/mui-theme-provider";
import { hasEnvVars } from "@/lib/utils";
import Link from "next/link";
import { Suspense } from "react";
import { Box, Drawer, List, ListItem, ListItemButton, ListItemText, Divider } from "@mui/material";
import { Dashboard, Group, People } from "@mui/icons-material";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MUIThemeProvider>
      <Box sx={{ display: 'flex' }}>
        <Drawer
          variant="permanent"
          sx={{
            width: 240,
            flexShrink: 0,
            '& .MuiDrawer-paper': {
              width: 240,
              boxSizing: 'border-box',
            },
          }}
        >
          <List sx={{ mt: 2 }}>
            <ListItem disablePadding>
              <Link href="/protected" style={{ textDecoration: 'none', color: 'inherit' }}>
                <ListItemButton>
                  <Dashboard sx={{ mr: 1 }} />
                  <ListItemText primary="Dashboard" />
                </ListItemButton>
              </Link>
            </ListItem>
            <ListItem disablePadding>
              <Link href="/protected/task-groups" style={{ textDecoration: 'none', color: 'inherit' }}>
                <ListItemButton>
                  <Group sx={{ mr: 1 }} />
                  <ListItemText primary="Task Groups" />
                </ListItemButton>
              </Link>
            </ListItem>
            <ListItem disablePadding>
              <Link href="/protected/shared-groups" style={{ textDecoration: 'none', color: 'inherit' }}>
                <ListItemButton>
                  <People sx={{ mr: 1 }} />
                  <ListItemText primary="Shared Groups" />
                </ListItemButton>
              </Link>
            </ListItem>
          </List>
          <Divider sx={{ my: 1 }} />
          <List>
            <ListItem>
              <ThemeToggle />
            </ListItem>
          </List>
        </Drawer>
        <Box component="main" sx={{ flexGrow: 1, p: 3 }}>
          <div className="flex justify-end mb-4">
            {!hasEnvVars ? (
              <EnvVarWarning />
            ) : (
              <Suspense>
                <AuthButton />
              </Suspense>
            )}
          </div>
          {children}
        </Box>
      </Box>
    </MUIThemeProvider>
  );
}
