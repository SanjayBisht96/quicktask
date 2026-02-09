'use client';

import { useState } from "react";
import { Box, Drawer, List, ListItem, ListItemButton, ListItemText, Divider, IconButton, AppBar, Toolbar, Typography } from "@mui/material";
import { Dashboard, Group, People, Menu as MenuIcon } from "@mui/icons-material";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";

interface HamburgerMenuProps {
  children: React.ReactNode;
}

export default function HamburgerMenu({ children }: HamburgerMenuProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  return (
    <Box sx={{ display: 'flex' }}>
      {/* App Bar with hamburger menu */}
      <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
        <Toolbar>
          <IconButton
            color="inherit"
            aria-label="toggle sidebar"
            edge="start"
            onClick={toggleSidebar}
            sx={{ mr: 2 }}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ 
            display: { xs: 'none', sm: 'block' }
          }}>
            Task Management
          </Typography>
        </Toolbar>
      </AppBar>

      {/* Sidebar Drawer */}
      <Drawer
        variant="temporary"
        open={sidebarOpen}
        onClose={toggleSidebar}
        ModalProps={{
          keepMounted: true, // Better open performance on mobile.
        }}
        sx={{
          '& .MuiDrawer-paper': {
            width: { xs: '280px', sm: '320px' },
            boxSizing: 'border-box',
          },
        }}
      >
        <Toolbar /> {/* Spacer for AppBar */}
        <List sx={{ mt: 2 }}>
          <ListItem disablePadding>
            <Link href="/protected" style={{ textDecoration: 'none', color: 'inherit' }}>
              <ListItemButton onClick={toggleSidebar}>
                <Dashboard sx={{ mr: 1 }} />
                <ListItemText primary="Dashboard" />
              </ListItemButton>
            </Link>
          </ListItem>
          <ListItem disablePadding>
            <Link href="/protected/task-groups" style={{ textDecoration: 'none', color: 'inherit' }}>
              <ListItemButton onClick={toggleSidebar}>
                <Group sx={{ mr: 1 }} />
                <ListItemText primary="My Groups" />
              </ListItemButton>
            </Link>
          </ListItem>
          <ListItem disablePadding>
            <Link href="/protected/shared-groups" style={{ textDecoration: 'none', color: 'inherit' }}>
              <ListItemButton onClick={toggleSidebar}>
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

      {/* Main content */}
      <Box component="main" sx={{ 
        flexGrow: 1, 
        p: { xs: 2, sm: 3 }, 
        mt: 8,
        width: '100%',
        overflow: 'hidden'
      }}>
        {children}
      </Box>
    </Box>
  );
}