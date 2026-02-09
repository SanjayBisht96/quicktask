import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  try {
    const supabase = await createClient();

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { groupId } = await params;

    // Check if user can view this group
    const { data: canView, error: viewError } = await supabase.rpc('can_view_group', {
      group_id_param: groupId
    });

    if (viewError || !canView) {
      return NextResponse.json({ error: 'Not found or access denied' }, { status: 404 });
    }

    const { data, error } = await supabase
      .from('task_groups')
      .select(`
        id, title, description, status, priority, due_date, sort_order, created_at,
        owner_id,
        profiles!task_groups_owner_id_fkey(email, user_name),
        group_members!left(
          role,
          status,
          profiles!group_members_user_id_fkey(email, user_name)
        )
      `)
      .eq('id', groupId)
      .single();

    if (error || !data) {
      console.error('Error fetching task group:', error);
      return NextResponse.json({ error: 'Task group not found' }, { status: 404 });
    }

    // Transform data similar to the collection endpoint
    const acceptedMembers = data.group_members?.filter((member: any) => member.status === 'accepted') || [];
    const currentUserMembership = acceptedMembers.find((member: any) => member.user_id === user.id);

    const ownerProfile = Array.isArray(data.profiles) ? data.profiles[0] : data.profiles;
    const ownerAsMember = {
      email: ownerProfile?.email,
      user_name: ownerProfile?.user_name,
      role: 'edit' as const
    };

    const ownerInMembers = acceptedMembers.some((member: any) => member.user_id === data.owner_id);
    const allMembers = ownerInMembers
      ? acceptedMembers.map((member: any) => ({
          email: member.profiles?.email,
          user_name: member.profiles?.user_name,
          role: member.role
        }))
      : [ownerAsMember, ...acceptedMembers.map((member: any) => ({
          email: member.profiles?.email,
          user_name: member.profiles?.user_name,
          role: member.role
        }))];

    const transformedData = {
      ...data,
      role: currentUserMembership?.role || (data.owner_id === user.id ? 'edit' : null),
      members: allMembers
    };

    return NextResponse.json({ data: transformedData });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  try {
    const supabase = await createClient();

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { groupId } = await params;

    // Check if user can edit this group
    const { data: canEdit, error: editError } = await supabase.rpc('can_edit_group', {
      group_id_param: groupId
    });

    if (editError || !canEdit) {
      return NextResponse.json({ error: 'Not found or access denied' }, { status: 403 });
    }

    const body = await request.json();
    const { title, description, status, priority, due_date, sort_order } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    const updateData: any = {
      title: title.trim(),
      description: description?.trim() || null,
      status: status || 'todo',
      priority: priority || 'medium',
      due_date: due_date || null,
      sort_order: sort_order || 0,
    };

    const { data, error } = await supabase
      .from('task_groups')
      .update(updateData)
      .eq('id', groupId)
      .select()
      .single();

    if (error) {
      console.error('Error updating task group:', error);
      return NextResponse.json({ error: 'Failed to update task group' }, { status: 500 });
    }

    return NextResponse.json({ data });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  try {
    const supabase = await createClient();

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { groupId } = await params;

    // Check if user is the owner (only owners can delete groups)
    const { data: groupData, error: groupError } = await supabase
      .from('task_groups')
      .select('owner_id')
      .eq('id', groupId)
      .single();

    if (groupError || !groupData) {
      return NextResponse.json({ error: 'Task group not found' }, { status: 404 });
    }

    if (groupData.owner_id !== user.id) {
      return NextResponse.json({ error: 'Only the owner can delete this group' }, { status: 403 });
    }

    const { error } = await supabase
      .from('task_groups')
      .delete()
      .eq('id', groupId);

    if (error) {
      console.error('Error deleting task group:', error);
      return NextResponse.json({ error: 'Failed to delete task group' }, { status: 500 });
    }

    return NextResponse.json({ message: 'Task group deleted successfully' });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}