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
  role: 'view' | 'edit';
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
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<Record<string, Task[]>>({});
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

  const fetchSharedGroups = async () => {
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('task_groups')
      .select(`
        id,
        title,
        description,
        status,
        priority,
        due_date,
        sort_order,
        created_at,
        owner_id,
        group_members!inner(role)
      `)
      .eq('group_members.user_id', user.id)
      .eq('group_members.status', 'accepted')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching shared groups:', error);
    } else {
      // Transform the data to include the role
      const transformedData = data?.map(group => ({
        ...group,
        role: group.group_members[0]?.role || 'view'
      })) || [];
      setSharedGroups(transformedData);
    }
    setLoading(false);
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
    fetchSharedGroups();
  }, []);

  const columns: MRT_ColumnDef<SharedTaskGroup>[] = [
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
      accessorKey: 'role',
      header: 'Your Role',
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
      id: 'actions',
      header: 'Actions',
      Cell: ({ row }) => (
        row.original.role === 'edit' ? (
          <Button
            variant="outlined"
            size="small"
            onClick={() => handleAddTask(row.original.id)}
          >
            Add Task
          </Button>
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