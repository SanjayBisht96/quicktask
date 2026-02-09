'use client';

import { useEffect, useState, Suspense } from 'react';
import { createClient } from '@/lib/supabase/client';
import { MaterialReactTable, type MRT_ColumnDef } from 'material-react-table';
import {
  Box,
  Typography,
  CircularProgress,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  FormControl,
  InputLabel,
  Select,
  MenuItem
} from '@mui/material';
import { Add, Share, Edit, Delete } from '@mui/icons-material';
import { profile } from 'console';

interface TaskGroup {
  id: string;
  title: string;
  description: string;
  status: 'todo' | 'in_progress' | 'completed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  due_date: string;
  sort_order: number;
  created_at: string;
  owner_id: string;
  profiles?: {
    email: string;
  };
}

interface Task {
  id: string;
  title: string;
  description: string;
  status: 'todo' | 'in_progress' | 'completed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  due_date: string;
  created_at: string;
}

export default function TaskGroupsPage() {
  const [taskGroups, setTaskGroups] = useState<TaskGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<Record<string, Task[]>>({});
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [formData, setFormData] = useState({ 
    title: '', 
    description: '', 
    status: 'todo' as 'todo' | 'in_progress' | 'completed',
    priority: 'medium' as 'low' | 'medium' | 'high' | 'urgent',
    due_date: '',
    sort_order: 0
  });
  const [taskFormData, setTaskFormData] = useState({
    title: '',
    description: '',
    status: 'todo' as 'todo' | 'in_progress' | 'completed',
    priority: 'medium' as 'low' | 'medium' | 'high' | 'urgent',
    due_date: '',
  });
  const [shareFormData, setShareFormData] = useState({
    email: '',
    role: 'view' as 'view' | 'edit',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supabase = createClient();

  const fetchTaskGroups = async () => {
    try {
      const response = await fetch('/api/task-groups'); // Show all groups (owned + shared)
      const result = await response.json();

      if (!response.ok) {
        console.error('Error fetching task groups:', result.error);
        return;
      }

      setTaskGroups(result.data || []);
      
      // Get current user ID for ownership checks
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUserId(user?.id || null);
    } catch (error) {
      console.error('Error fetching task groups:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTaskGroups();  
  }, []);

  const handleCreateTaskGroup = async () => {
    if (!formData.title.trim()) {
      setError('Title is required');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/task-groups', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: formData.title.trim(),
          description: formData.description.trim() || null,
          status: formData.status,
          priority: formData.priority,
          due_date: formData.due_date || null,
          sort_order: formData.sort_order,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || 'Failed to create task group');
        return;
      }

      setTaskGroups(prev => [result.data, ...prev]);
      setDialogOpen(false);
      setFormData({
        title: '',
        description: '',
        status: 'todo',
        priority: 'medium',
        due_date: '',
        sort_order: 0
      });
    } catch (err) {
      setError('Failed to create task group');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateTaskGroup = async () => {
    if (!formData.title.trim() || !editingGroupId) {
      setError('Title is required');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch(`/api/task-groups/${editingGroupId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: formData.title.trim(),
          description: formData.description.trim() || null,
          status: formData.status,
          priority: formData.priority,
          due_date: formData.due_date || null,
          sort_order: formData.sort_order,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || 'Failed to update task group');
        return;
      }

      setTaskGroups(prev => prev.map(g => g.id === editingGroupId ? result.data : g));
      setDialogOpen(false);
      setEditingGroupId(null);
      setFormData({
        title: '',
        description: '',
        status: 'todo',
        priority: 'medium',
        due_date: '',
        sort_order: 0
      });
    } catch (err) {
      setError('Failed to update task group');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddTask = async (groupId: string) => {
    // Check if user can edit this group (owner or has edit permission)
    try {
      const response = await fetch(`/api/task-groups/${groupId}/permissions`);
      const result = await response.json();
      
      if (!response.ok || !result.canEdit) {
        setError('You do not have permission to add tasks to this group');
        return;
      }
    } catch (err) {
      setError('Failed to check permissions');
      return;
    }

    setSelectedGroupId(groupId);
    setTaskFormData({
      title: '',
      description: '',
      status: 'todo',
      priority: 'medium',
      due_date: '',
    });
    setTaskDialogOpen(true);
  };

  const handleShareGroup = (groupId: string) => {
    // Only owners can share groups
    const group = taskGroups.find(g => g.id === groupId);
    if (!group || group.owner_id !== currentUserId) {
      setError('Only group owners can share groups');
      return;
    }

    setSelectedGroupId(groupId);
    setShareDialogOpen(true);
  };

  const handleEditGroup = (groupId: string) => {
    // Check if user can edit this group
    const group = taskGroups.find(g => g.id === groupId);
    if (!group) return;

    // For now, only owners can edit. Later we can check permissions via API
    if (group.owner_id !== currentUserId) {
      setError('Only group owners can edit groups');
      return;
    }

    setEditingGroupId(groupId);
    setFormData({
      title: group.title,
      description: group.description || '',
      status: group.status,
      priority: group.priority,
      due_date: group.due_date ? new Date(group.due_date).toISOString().slice(0, 16) : '',
      sort_order: group.sort_order
    });
    setDialogOpen(true);
  };

  const handleDeleteGroup = async (groupId: string) => {
    // Only owners can delete groups
    const group = taskGroups.find(g => g.id === groupId);
    if (!group || group.owner_id !== currentUserId) {
      setError('Only group owners can delete groups');
      return;
    }

    if (!confirm('Are you sure you want to delete this task group? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await fetch(`/api/task-groups/${groupId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const result = await response.json();
        setError(result.error || 'Failed to delete task group');
        return;
      }

      setTaskGroups(prev => prev.filter(g => g.id !== groupId));
    } catch (err) {
      setError('Failed to delete task group');
    }
  };

  const handleCreateTask = async () => {
    if (!taskFormData.title.trim() || !selectedGroupId) {
      setError('Title is required and group must be selected');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          group_id: selectedGroupId,
          title: taskFormData.title.trim(),
          description: taskFormData.description.trim() || null,
          status: taskFormData.status,
          priority: taskFormData.priority,
          due_date: taskFormData.due_date || null,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || 'Failed to create task');
        return;
      }

      // Add the new task to the tasks state for the group
      setTasks(prev => ({
        ...prev,
        [selectedGroupId]: [result.data, ...(prev[selectedGroupId] || [])]
      }));
      setTaskDialogOpen(false);
      setTaskFormData({
        title: '',
        description: '',
        status: 'todo',
        priority: 'medium',
        due_date: '',
      });
      setSelectedGroupId(null);
    } catch (err) {
      setError('Failed to create task');
    } finally {
      setSubmitting(false);
    }
  };

  const handleShareSubmit = async () => {
    if (!shareFormData.email.trim() || !selectedGroupId) {
      setError('Email is required and group must be selected');
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(shareFormData.email)) {
      setError('Please enter a valid email address');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/share-group', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          groupId: selectedGroupId,
          email: shareFormData.email.trim(),
          role: shareFormData.role,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Failed to send invitation');
        return;
      }

      setShareDialogOpen(false);
      setShareFormData({
        email: '',
        role: 'view',
      });
      setSelectedGroupId(null);

    } catch (err) {
      setError('Failed to send invitation');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDialogClose = () => {
    setDialogOpen(false);
    setEditingGroupId(null);
    setFormData({ 
      title: '', 
      description: '', 
      status: 'todo',
      priority: 'medium',
      due_date: '',
      sort_order: 0
    });
    setError(null);
  };

  const loadTasksForGroup = async (groupId: string) => {
    if (tasks[groupId]) return; // Already loaded

    try {
      const response = await fetch(`/api/tasks?groupId=${groupId}`);
      const result = await response.json();

      if (!response.ok) {
        console.error('Error fetching tasks:', result.error);
        return;
      }

      setTasks(prev => ({
        ...prev,
        [groupId]: result.data || []
      }));
    } catch (error) {
      console.error('Error fetching tasks:', error);
    }
  };

  const columns: MRT_ColumnDef<TaskGroup>[] = [
    {
      accessorKey: 'title',
      header: 'Title',
      size: 200,
      Cell: ({ row }) => (
        <Box>
          <Typography variant="body1">{row.original.title}</Typography>
          {row.original.owner_id !== currentUserId && (
            <Typography variant="caption" color="text.secondary">
              Shared by {row.original.profiles?.email}
            </Typography>
          )}
        </Box>
      ),
    },
    {
      accessorKey: 'description',
      header: 'Description',
      size: 150,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      size: 100,
    },
    {
      accessorKey: 'priority',
      header: 'Priority',
      size: 100,
    },
    {
      accessorKey: 'due_date',
      header: 'Due Date',
      size: 120,
    },
    {
      accessorKey: 'sort_order',
      header: 'Sort Order',
      size: 100,
    },
    {
      accessorKey: 'created_at',
      header: 'Created At',
      size: 150,
    },
    {
      id: 'actions',
      header: 'Actions',
      size: 200,
      Cell: ({ row }) => {
        const isOwner = row.original.owner_id === currentUserId;
        return (
          <Box display="flex" gap={1} flexWrap="wrap">
            <Button
              variant="outlined"
              size="small"
              onClick={() => handleAddTask(row.original.id)}
            >
              Add Task
            </Button>
            <Button
              variant="outlined"
              size="small"
              startIcon={<Edit />}
              onClick={() => handleEditGroup(row.original.id)}
              disabled={!isOwner}
            >
              Edit
            </Button>
            <Button
              variant="outlined"
              size="small"
              startIcon={<Delete />}
              onClick={() => handleDeleteGroup(row.original.id)}
              disabled={!isOwner}
              color="error"
            >
              Delete
            </Button>
            <Button
              variant="outlined"
              size="small"
              startIcon={<Share />}
              onClick={() => handleShareGroup(row.original.id)}
              disabled={!isOwner}
            >
              Share
            </Button>
          </Box>
        );
      },
    },
  ];

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h4" component="h1">
          My Task Groups
        </Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => {
            setEditingGroupId(null);
            setFormData({ 
              title: '', 
              description: '', 
              status: 'todo',
              priority: 'medium',
              due_date: '',
              sort_order: 0
            });
            setDialogOpen(true);
          }}
        >
          New Task Group
        </Button>
      </Box>
      <Suspense fallback={<CircularProgress />}>
        <MaterialReactTable
          columns={columns}
          data={taskGroups}
          state={{ isLoading: loading }}
          enableExpanding
          enableColumnResizing
          enableColumnOrdering
          enableColumnDragging={false}
          enableColumnActions={false}
          enableColumnFilters={false}
          enablePagination={false}
          enableSorting={false}
          enableBottomToolbar={false}
          enableTopToolbar={false}
          muiTableProps={{
            sx: {
              '& .MuiTable-root': {
                minWidth: '800px',
              },
            },
          }}
          muiTableContainerProps={{
            sx: {
              maxHeight: '70vh',
              overflow: 'auto',
            },
          }}
          initialState={{
            columnVisibility: {
              description: false,
              sort_order: false,
              created_at: false,
            },
          }}
          renderDetailPanel={({ row }) => {
            // Load tasks when the detail panel is first rendered
            if (!tasks[row.original.id]) {
              loadTasksForGroup(row.original.id);
            }
            return (
              <Box sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>
                  Tasks in {row.original.title}
                </Typography>
                {tasks[row.original.id] ? (
                  tasks[row.original.id].length > 0 ? (
                    <Box>
                      {tasks[row.original.id].map((task) => (
                        <Box key={task.id} sx={{ mb: 1, p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                          <Typography variant="subtitle1">{task.title}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            Status: {task.status} | Priority: {task.priority}
                          </Typography>
                          {task.description && (
                            <Typography variant="body2">{task.description}</Typography>
                          )}
                        </Box>
                      ))}
                    </Box>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      No tasks in this group yet.
                    </Typography>
                  )
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Loading tasks...
                  </Typography>
                )}
              </Box>
            );
          }}
          muiTableBodyRowProps={({ row }) => ({
            sx: { cursor: 'pointer' },
          })}
        />
      </Suspense>

      <Dialog open={dialogOpen} onClose={handleDialogClose} maxWidth="sm" fullWidth>
        <DialogTitle>{editingGroupId ? 'Edit Task Group' : 'Create New Task Group'}</DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <TextField
            autoFocus
            margin="dense"
            label="Title"
            fullWidth
            variant="outlined"
            value={formData.title}
            onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
            required
            sx={{ mb: 2 }}
          />
          <TextField
            margin="dense"
            label="Description"
            fullWidth
            variant="outlined"
            multiline
            rows={3}
            value={formData.description}
            onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
            sx={{ mb: 2 }}
          />
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={formData.status}
              label="Status"
              onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as any }))}
            >
              <MenuItem value="todo">To Do</MenuItem>
              <MenuItem value="in_progress">In Progress</MenuItem>
              <MenuItem value="completed">Completed</MenuItem>
            </Select>
          </FormControl>
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Priority</InputLabel>
            <Select
              value={formData.priority}
              label="Priority"
              onChange={(e) => setFormData(prev => ({ ...prev, priority: e.target.value as any }))}
            >
              <MenuItem value="low">Low</MenuItem>
              <MenuItem value="medium">Medium</MenuItem>
              <MenuItem value="high">High</MenuItem>
              <MenuItem value="urgent">Urgent</MenuItem>
            </Select>
          </FormControl>
          <TextField
            margin="dense"
            label="Due Date"
            type="datetime-local"
            fullWidth
            variant="outlined"
            value={formData.due_date}
            onChange={(e) => setFormData(prev => ({ ...prev, due_date: e.target.value }))}
            sx={{ mb: 2 }}
            InputLabelProps={{
              shrink: true,
            }}
          />
          <TextField
            margin="dense"
            label="Sort Order"
            type="number"
            fullWidth
            variant="outlined"
            value={formData.sort_order}
            onChange={(e) => setFormData(prev => ({ ...prev, sort_order: parseInt(e.target.value) || 0 }))}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleDialogClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            onClick={editingGroupId ? handleUpdateTaskGroup : handleCreateTaskGroup}
            variant="contained"
            disabled={submitting || !formData.title.trim()}
          >
            {submitting ? (editingGroupId ? 'Updating...' : 'Creating...') : (editingGroupId ? 'Update' : 'Create')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={taskDialogOpen} onClose={() => setTaskDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create New Task</DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <TextField
            autoFocus
            margin="dense"
            label="Title"
            fullWidth
            variant="outlined"
            value={taskFormData.title}
            onChange={(e) => setTaskFormData(prev => ({ ...prev, title: e.target.value }))}
            required
            sx={{ mb: 2 }}
          />
          <TextField
            margin="dense"
            label="Description"
            fullWidth
            variant="outlined"
            multiline
            rows={3}
            value={taskFormData.description}
            onChange={(e) => setTaskFormData(prev => ({ ...prev, description: e.target.value }))}
            sx={{ mb: 2 }}
          />
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={taskFormData.status}
              label="Status"
              onChange={(e) => setTaskFormData(prev => ({ ...prev, status: e.target.value as any }))}
            >
              <MenuItem value="todo">To Do</MenuItem>
              <MenuItem value="in_progress">In Progress</MenuItem>
              <MenuItem value="completed">Completed</MenuItem>
            </Select>
          </FormControl>
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Priority</InputLabel>
            <Select
              value={taskFormData.priority}
              label="Priority"
              onChange={(e) => setTaskFormData(prev => ({ ...prev, priority: e.target.value as any }))}
            >
              <MenuItem value="low">Low</MenuItem>
              <MenuItem value="medium">Medium</MenuItem>
              <MenuItem value="high">High</MenuItem>
              <MenuItem value="urgent">Urgent</MenuItem>
            </Select>
          </FormControl>
          <TextField
            margin="dense"
            label="Due Date"
            type="datetime-local"
            fullWidth
            variant="outlined"
            value={taskFormData.due_date}
            onChange={(e) => setTaskFormData(prev => ({ ...prev, due_date: e.target.value }))}
            InputLabelProps={{
              shrink: true,
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTaskDialogOpen(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button
            onClick={handleCreateTask}
            variant="contained"
            disabled={submitting || !taskFormData.title.trim()}
          >
            {submitting ? 'Creating...' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={shareDialogOpen} onClose={() => setShareDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Share Task Group</DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <TextField
            autoFocus
            margin="dense"
            label="Email Address"
            type="email"
            fullWidth
            variant="outlined"
            value={shareFormData.email}
            onChange={(e) => setShareFormData(prev => ({ ...prev, email: e.target.value }))}
            required
            sx={{ mb: 2 }}
            helperText="Enter the email address of the person you want to invite"
          />
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Role</InputLabel>
            <Select
              value={shareFormData.role}
              label="Role"
              onChange={(e) => setShareFormData(prev => ({ ...prev, role: e.target.value as any }))}
            >
              <MenuItem value="view">View Only</MenuItem>
              <MenuItem value="edit">Can Edit</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShareDialogOpen(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button
            onClick={handleShareSubmit}
            variant="contained"
            disabled={submitting || !shareFormData.email.trim()}
          >
            {submitting ? 'Sharing...' : 'Share'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}