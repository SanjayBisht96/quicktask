'use client';

import { useEffect, useState, Suspense } from 'react';
import { createClient } from '@/lib/supabase/client';
import { MaterialReactTable, type MRT_ColumnDef } from 'material-react-table';
import { Box, Typography, CircularProgress } from '@mui/material';

interface TaskGroup {
  id: string;
  title: string;
  description: string;
  created_at: string;
}

export default function TaskGroupsPage() {
  const [taskGroups, setTaskGroups] = useState<TaskGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    const fetchTaskGroups = async () => {
      const { data, error } = await supabase
        .from('task_groups')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching task groups:', error);
      } else {
        setTaskGroups(data || []);
      }
      setLoading(false);
    };

    fetchTaskGroups();
  }, [supabase]);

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
      accessorKey: 'created_at',
      header: 'Created At',
    },
  ];

  return (
    <Box>
      <Typography variant="h4" component="h1" gutterBottom>
        Task Groups
      </Typography>
      <Suspense fallback={<CircularProgress />}>
        <MaterialReactTable
          columns={columns}
          data={taskGroups}
          state={{ isLoading: loading }}
        />
      </Suspense>
    </Box>
  );
}