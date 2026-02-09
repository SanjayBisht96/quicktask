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

    // Check if user can view this group using the SECURITY DEFINER function
    const { data: canView, error: viewError } = await supabase.rpc('can_view_group', {
      group_id_param: groupId
    });

    if (viewError) {
      console.error('Error checking view permissions:', viewError);
      return NextResponse.json({ error: 'Failed to check view permissions' }, { status: 500 });
    }

    // Check if user can edit this group using the SECURITY DEFINER function
    const { data: canEdit, error: editError } = await supabase.rpc('can_edit_group', {
      group_id_param: groupId
    });

    if (editError) {
      console.error('Error checking edit permissions:', editError);
      return NextResponse.json({ error: 'Failed to check edit permissions' }, { status: 500 });
    }

    return NextResponse.json({ canView, canEdit });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}