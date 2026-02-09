'use client';

import { useEffect, useState, Suspense, useRef } from 'react';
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
import { Add, Edit, Delete } from '@mui/icons-material';
import { group } from 'console';

interface SharedTaskGroup {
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
  role: 'view' | 'edit' | null;
  members: Array<{
    email: string;
    user_name: string | null;
    role: 'view' | 'edit';
  }>;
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

export default function SharedGroupsPage() {
  const [sharedGroups, setSharedGroups] = useState<SharedTaskGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [editTaskDialogOpen, setEditTaskDialogOpen] = useState(false);
  const [editGroupDialogOpen, setEditGroupDialogOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<Record<string, Task[]>>({});
  const [taskFormData, setTaskFormData] = useState({
    title: '',
    description: '',
    status: 'todo' as 'todo' | 'in_progress' | 'completed',
    priority: 'medium' as 'low' | 'medium' | 'high' | 'urgent',
    due_date: '',
  });
  const [groupFormData, setGroupFormData] = useState({
    title: '',
    description: '',
    status: 'todo' as 'todo' | 'in_progress' | 'completed',
    priority: 'medium' as 'low' | 'medium' | 'high' | 'urgent',
    due_date: '',
    sort_order: 0
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [realtimeUpdateTrigger, setRealtimeUpdateTrigger] = useState(0);
  const loadedGroupsRef = useRef<Set<string>>(new Set());
  const supabase = createClient();

  const fetchSharedGroups = async () => {
    try {
      const response = await fetch('/api/shared-groups');
      const result = await response.json();

      if (!response.ok) {
        console.error('Error fetching shared groups:', result.error);
        return;
      }

      setSharedGroups(result.data || []);
      
      // Get current user ID for member management
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUserId(user?.id || null);
    } catch (error) {
      console.error('Error fetching shared groups:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddTask = (groupId: string) => {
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

  const loadTasksForGroup = async (groupId: string, force = false) => {
    if (tasks[groupId] && !force) return; // Already loaded and not forcing reload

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
      
      // Track that this group has been loaded
      loadedGroupsRef.current.add(groupId);
    } catch (error) {
      console.error('Error fetching tasks:', error);
    }
  };

  const handleRemoveMember = async (groupId: string, memberEmail: string) => {
    if (!confirm(`Are you sure you want to remove ${memberEmail} from this group?`)) {
      return;
    }

    try {
      const response = await fetch('/api/shared-groups', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          groupId,
          email: memberEmail,
        }),
      });

      if (!response.ok) {
        const result = await response.json();
        setError(result.error || 'Failed to remove member');
        return;
      }

      // Refresh the shared groups to show updated member list
      await fetchSharedGroups();
    } catch (err) {
      setError('Failed to remove member');
    }
  };

  const handleEditTask = (task: Task, groupId: string) => {
    setEditingTask(task);
    setEditingGroupId(groupId);
    setTaskFormData({
      title: task.title,
      description: task.description || '',
      status: task.status,
      priority: task.priority,
      due_date: task.due_date || '',
    });
    setEditTaskDialogOpen(true);
  };

  const handleEditGroup = (groupId: string) => {
    const group = sharedGroups.find(g => g.id === groupId);
    if (!group || group.role !== 'edit') {
      setError('You do not have permission to edit this group');
      return;
    }

    setEditingGroupId(groupId);
    setGroupFormData({
      title: group.title,
      description: group.description || '',
      status: group.status,
      priority: group.priority,
      due_date: group.due_date ? new Date(group.due_date).toISOString().slice(0, 16) : '',
      sort_order: group.sort_order
    });
    setEditGroupDialogOpen(true);
  };

  const handleDeleteGroup = async (groupId: string) => {
    const group = sharedGroups.find(g => g.id === groupId);
    if (!group || group.role !== 'edit') {
      setError('You do not have permission to delete this group');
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

      setSharedGroups(prev => prev.filter(g => g.id !== groupId));
    } catch (err) {
      setError('Failed to delete task group');
    }
  };

  const handleUpdateTask = async () => {
    if (!taskFormData.title.trim() || !editingTask) {
      setError('Title is required');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch(`/api/tasks/${editingTask.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: taskFormData.title.trim(),
          description: taskFormData.description.trim() || null,
          status: taskFormData.status,
          priority: taskFormData.priority,
          due_date: taskFormData.due_date || null,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || 'Failed to update task');
        return;
      }

      // Update the task in the tasks state
      setTasks(prev => ({
        ...prev,
        [editingGroupId!]: prev[editingGroupId!]?.map(task =>
          task.id === editingTask!.id ? result.data : task
        ) || []
      }));

      setEditTaskDialogOpen(false);
      setEditingTask(null);
      setEditingGroupId(null);
      setTaskFormData({
        title: '',
        description: '',
        status: 'todo',
        priority: 'medium',
        due_date: '',
      });
    } catch (err) {
      setError('Failed to update task');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateGroup = async () => {
    if (!groupFormData.title.trim() || !editingGroupId) {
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
          title: groupFormData.title.trim(),
          description: groupFormData.description.trim() || null,
          status: groupFormData.status,
          priority: groupFormData.priority,
          due_date: groupFormData.due_date || null,
          sort_order: groupFormData.sort_order,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || 'Failed to update task group');
        return;
      }

      setSharedGroups(prev => prev.map(g => g.id === editingGroupId ? result.data : g));
      setEditGroupDialogOpen(false);
      setEditingGroupId(null);
      setGroupFormData({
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

  const handleDeleteTask = async (taskId: string, groupId: string) => {
    if (!confirm('Are you sure you want to delete this task?')) {
      return;
    }

    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const result = await response.json();
        setError(result.error || 'Failed to delete task');
        return;
      }

      // Remove the task from the tasks state
      setTasks(prev => ({
        ...prev,
        [groupId]: prev[groupId]?.filter(task => task.id !== taskId) || []
      }));
    } catch (err) {
      setError('Failed to delete task');
    }
  };

  useEffect(() => {
    fetchSharedGroups();

    // Set up realtime subscriptions
    const taskGroupsChannel = supabase
      .channel('my_task_groups')
      .on('postgres_changes', {
        event: '*',
        schema: 'public', 
        table: 'task_groups'
      }, (payload) => {
        console.log('Task group change received:', payload);
        // Trigger data refresh
        setRealtimeUpdateTrigger(prev => prev + 1);
      })
      .subscribe((status) => {
        console.log('Shared task groups channel status:', status);
      });

    const tasksChannel = supabase
      .channel('shared_tasks')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tasks',
        },
        (payload) => {
          console.log('Task change received:', payload);
          // Trigger data refresh
          setRealtimeUpdateTrigger(prev => prev + 1);
        }
      )
      .subscribe((status) => {
        console.log('Shared tasks channel status:', status);
      });

    const groupMembersChannel = supabase
      .channel('shared_group_members')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'group_members',
        },
        (payload) => {
          console.log('Group member change received:', payload);
          // Trigger data refresh
          setRealtimeUpdateTrigger(prev => prev + 1);
        }
      )
      .subscribe((status) => {
        console.log('Shared group members channel status:', status);
      });

    // Cleanup subscriptions on unmount
    return () => {
      supabase.removeChannel(taskGroupsChannel);
      supabase.removeChannel(tasksChannel);
      supabase.removeChannel(groupMembersChannel);
    };
  }, []);

  // Effect to handle realtime updates
  useEffect(() => {
    if (realtimeUpdateTrigger > 0) {
      // Refresh shared groups
      fetchSharedGroups();
      
      // Refresh tasks for all loaded groups
      loadedGroupsRef.current.forEach(groupId => {
        loadTasksForGroup(groupId, true); // Force reload
      });
    }
  }, [realtimeUpdateTrigger]);

  const columns: MRT_ColumnDef<SharedTaskGroup>[] = [
    {
      accessorKey: 'title',
      header: 'Title',
      size: 200,
      Cell: ({ row }) => (
        <Box>
          <Typography variant="body1">{row.original.title}</Typography>
          <Typography variant="caption" color="text.secondary">
            Owned by {row.original.profiles?.email}
          </Typography>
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
      accessorKey: 'role',
      header: 'Your Role',
      size: 100,
      Cell: ({ cell }) => (
        <Typography variant="body2" sx={{
          textTransform: 'capitalize',
          color: cell.getValue() === 'edit' ? 'success.main' : 'text.secondary'
        }}>
          {cell.getValue() as string}
        </Typography>
      ),
    },
    {
      id: 'members',
      header: 'Members',
      size: 200,
      Cell: ({ row }) => (
        <Box>
          {row.original.members && row.original.members.length > 0 ? (
            <Box display="flex" flexWrap="wrap" gap={0.5}>
              {row.original.members.map((member, index) => (
                <Box key={index} display="flex" alignItems="center" gap={0.5}>
                  <Typography variant="body2" sx={{ fontSize: '0.75rem' }}>
                    {member.user_name || member.email}
                  </Typography>
                  <Typography variant="caption" sx={{ 
                    fontSize: '0.65rem',
                    color: member.role === 'edit' ? 'success.main' : 'text.secondary',
                    textTransform: 'uppercase'
                  }}>
                    ({member.role})
                  </Typography>
                  {/* Show remove button for group owners */}
                  {row.original.owner_id === currentUserId && member.email !== row.original.profiles?.email && (
                    <Button
                      size="small"
                      variant="outlined"
                      color="error"
                      sx={{ fontSize: '0.6rem', minWidth: 'auto', padding: '2px 6px' }}
                      onClick={() => handleRemoveMember(row.original.id, member.email)}
                    >
                      Remove
                    </Button>
                  )}
                  {index < row.original.members.length - 1 && (
                    <Typography variant="body2" color="text.secondary">•</Typography>
                  )}
                </Box>
              ))}
            </Box>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No members
            </Typography>
          )}
        </Box>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      Cell: ({ row }) => (
        row.original.role === 'edit' ? (
          <Box display="flex" gap={1}>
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
            >
              Edit
            </Button>
            <Button
              variant="outlined"
              size="small"
              startIcon={<Delete />}
              onClick={() => handleDeleteGroup(row.original.id)}
              color="error"
            >
              Delete
            </Button>
          </Box>
        ) : (
          <Typography variant="body2" color="text.secondary">
            View Only
          </Typography>
        )
      ),
    },
  ];

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h4" component="h1">
          Shared Task Groups
        </Typography>
      </Box>
      <Suspense fallback={<CircularProgress />}>
        <MaterialReactTable
          columns={columns}
          data={sharedGroups}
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
              role: false,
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
                          <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                            <Box flex={1}>
                              <Typography variant="subtitle1">{task.title}</Typography>
                              <Typography variant="body2" color="text.secondary">
                                Status: {task.status} | Priority: {task.priority}
                              </Typography>
                              {task.description && (
                                <Typography variant="body2">{task.description}</Typography>
                              )}
                            </Box>
                            {row.original.role === 'edit' && (
                              <Box display="flex" gap={0.5} ml={1}>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  color="primary"
                                  onClick={() => handleEditTask(task, row.original.id)}
                                  sx={{ minWidth: 'auto', padding: '4px 8px' }}
                                >
                                  Edit
                                </Button>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  color="error"
                                  onClick={() => handleDeleteTask(task.id, row.original.id)}
                                  sx={{ minWidth: 'auto', padding: '4px 8px' }}
                                >
                                  Delete
                                </Button>
                              </Box>
                            )}
                          </Box>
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

      <Dialog open={editTaskDialogOpen} onClose={() => setEditTaskDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Task</DialogTitle>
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
          <Button onClick={() => setEditTaskDialogOpen(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button
            onClick={handleUpdateTask}
            variant="contained"
            disabled={submitting || !taskFormData.title.trim()}
          >
            {submitting ? 'Updating...' : 'Update'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={editGroupDialogOpen} onClose={() => setEditGroupDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Task Group</DialogTitle>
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
            value={groupFormData.title}
            onChange={(e) => setGroupFormData(prev => ({ ...prev, title: e.target.value }))}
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
            value={groupFormData.description}
            onChange={(e) => setGroupFormData(prev => ({ ...prev, description: e.target.value }))}
            sx={{ mb: 2 }}
          />
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={groupFormData.status}
              label="Status"
              onChange={(e) => setGroupFormData(prev => ({ ...prev, status: e.target.value as any }))}
            >
              <MenuItem value="todo">To Do</MenuItem>
              <MenuItem value="in_progress">In Progress</MenuItem>
              <MenuItem value="completed">Completed</MenuItem>
            </Select>
          </FormControl>
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Priority</InputLabel>
            <Select
              value={groupFormData.priority}
              label="Priority"
              onChange={(e) => setGroupFormData(prev => ({ ...prev, priority: e.target.value as any }))}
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
            value={groupFormData.due_date}
            onChange={(e) => setGroupFormData(prev => ({ ...prev, due_date: e.target.value }))}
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
            value={groupFormData.sort_order}
            onChange={(e) => setGroupFormData(prev => ({ ...prev, sort_order: parseInt(e.target.value) || 0 }))}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditGroupDialogOpen(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button
            onClick={handleUpdateGroup}
            variant="contained"
            disabled={submitting || !groupFormData.title.trim()}
          >
            {submitting ? 'Updating...' : 'Update'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}