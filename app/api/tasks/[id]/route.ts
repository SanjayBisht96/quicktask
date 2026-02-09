import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: taskId } = await params;
    const body = await request.json();
    const { title, description, status, priority, due_date } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    // Verify user has edit permissions for the task's group
    const { data: taskCheck, error: taskError } = await supabase
      .from('tasks')
      .select('group_id')
      .eq('id', taskId)
      .single();

    if (taskError || !taskCheck) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    // Check if user can edit this group
    const { data: canEdit, error: permissionError } = await supabase.rpc('can_edit_group', {
      group_id_param: taskCheck.group_id
    });

    if (permissionError || !canEdit) {
      return NextResponse.json({ error: 'You do not have permission to edit this task' }, { status: 403 });
    }

    // Update the task
    const { data, error } = await supabase
      .from('tasks')
      .update({
        title: title.trim(),
        description: description?.trim() || null,
        status: status || 'todo',
        priority: priority || 'medium',
        due_date: due_date || null,
      })
      .eq('id', taskId)
      .select()
      .single();

    if (error) {
      console.error('Error updating task:', error);
      return NextResponse.json({ error: 'Failed to update task' }, { status: 500 });
    }

    return NextResponse.json({ data });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: taskId } = await params;

    // Verify user has edit permissions for the task's group
    const { data: taskCheck, error: taskError } = await supabase
      .from('tasks')
      .select('group_id')
      .eq('id', taskId)
      .single();

    if (taskError || !taskCheck) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    // Check if user can edit this group
    const { data: canEdit, error: permissionError } = await supabase.rpc('can_edit_group', {
      group_id_param: taskCheck.group_id
    });

    if (permissionError || !canEdit) {
      return NextResponse.json({ error: 'You do not have permission to delete this task' }, { status: 403 });
    }

    // Delete the task
    const { error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', taskId);

    if (error) {
      console.error('Error deleting task:', error);
      return NextResponse.json({ error: 'Failed to delete task' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}