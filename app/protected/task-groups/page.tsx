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
import { Add } from '@mui/icons-material';

interface TaskGroup {
  id: string;
  title: string;
  description: string;
  status: 'todo' | 'in_progress' | 'completed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  due_date: string;
  sort_order: number;
  created_at: string;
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
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<Record<string, Task[]>>({});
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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supabase = createClient();

  const fetchTaskGroups = async () => {
    const { data, error } = await supabase
      .from('task_groups')
      .select('id, title, description, status, priority, due_date, sort_order, created_at')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching task groups:', error);
    } else {
      setTaskGroups(data || []);
    }
    setLoading(false);
  };

  const handleCreateTaskGroup = async () => {
    if (!formData.title.trim()) {
      setError('Title is required');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        setError('User not authenticated');
        return;
      }

      const { data, error } = await supabase
        .from('task_groups')
        .insert({
          owner_id: user.id,
          title: formData.title.trim(),
          description: formData.description.trim() || null,
          status: formData.status,
          priority: formData.priority,
          due_date: formData.due_date || null,
          sort_order: formData.sort_order,
        })
        .select()
        .single();

      if (error) {
        setError(error.message);
      } else {
        setTaskGroups(prev => [data, ...prev]);
        setDialogOpen(false);
        setFormData({ 
          title: '', 
          description: '', 
          status: 'todo',
          priority: 'medium',
          due_date: '',
          sort_order: 0
        });
      }
    } catch (err) {
      setError('Failed to create task group');
    } finally {
      setSubmitting(false);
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
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        setError('User not authenticated');
        return;
      }

      const { data, error } = await supabase
        .from('tasks')
        .insert({
          group_id: selectedGroupId,
          title: taskFormData.title.trim(),
          description: taskFormData.description.trim() || null,
          status: taskFormData.status,
          priority: taskFormData.priority,
          due_date: taskFormData.due_date || null,
        })
        .select()
        .single();

      if (error) {
        setError(error.message);
      } else {
        // Add the new task to the tasks state for the group
        setTasks(prev => ({
          ...prev,
          [selectedGroupId]: [data, ...(prev[selectedGroupId] || [])]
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
      }
    } catch (err) {
      setError('Failed to create task');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDialogClose = () => {
    setDialogOpen(false);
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

    const { data, error } = await supabase
      .from('tasks')
      .select('id, title, description, status, priority, due_date, created_at')
      .eq('group_id', groupId)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setTasks(prev => ({
        ...prev,
        [groupId]: data
      }));
    }
  };

  useEffect(() => {
    fetchTaskGroups();
  }, []);

  const columns: MRT_ColumnDef<TaskGroup>[] = [
    {
      accessorKey: 'title',
      header: 'Title',
    },
    {
      accessorKey: 'description',
      header: 'Description',
    },
    {
      accessorKey: 'status',
      header: 'Status',
    },
    {
      accessorKey: 'priority',
      header: 'Priority',
    },
    {
      accessorKey: 'due_date',
      header: 'Due Date',
    },
    {
      accessorKey: 'sort_order',
      header: 'Sort Order',
    },
    {
      accessorKey: 'created_at',
      header: 'Created At',
    },
    {
      id: 'actions',
      header: 'Actions',
      Cell: ({ row }) => (
        <Button
          variant="outlined"
          size="small"
          onClick={() => handleAddTask(row.original.id)}
        >
          Add Task
        </Button>
      ),
    },
  ];

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h4" component="h1">
          Task Groups
        </Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => {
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
        <DialogTitle>Create New Task Group</DialogTitle>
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
            onClick={handleCreateTaskGroup}
            variant="contained"
            disabled={submitting || !formData.title.trim()}
          >
            {submitting ? 'Creating...' : 'Create'}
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
    </Box>
  );
}