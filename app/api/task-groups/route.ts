import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/dist/server/request/cookies';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const filter = searchParams.get('filter'); // 'owned', 'shared', or null for all

    let selectFields = `
      id, title, description, status, priority, due_date, sort_order, created_at,
      owner_id,
      profiles!task_groups_owner_id_fkey(email)
    `;

    // Include members data only for shared groups or all groups
    if (filter === 'shared' || !filter) {
      selectFields += `,
        group_members!left(
          role, 
          status,
          profiles!group_members_user_id_fkey(email, user_name)
        )
      `;
    }

    let query = supabase
      .from('task_groups')
      .select(selectFields);

    if (filter === 'owned') {
      query = query.eq('owner_id', user.id);
    } else if (filter === 'shared') {
      query = query
        .eq('group_members.user_id', user.id)
        .eq('group_members.status', 'accepted');
    } else {
      // All groups (owned + shared)
      query = query.or(`owner_id.eq.${user.id},and(group_members.user_id.eq.${user.id},group_members.status.eq.accepted)`);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching task groups:', error);
      return NextResponse.json({ error: 'Failed to fetch task groups' }, { status: 500 });
    }

    // Transform data to include role for shared groups and filter accepted members
    const transformedData = data?.map((group: any) => {
      if (!group || typeof group !== 'object') return null;

      let result: any = {
        ...group,
        role: null as string | null
      };

      // Only process members if they exist (for shared/all groups)
      if (group.group_members) {
        const acceptedMembers = group.group_members?.filter((member: any) => member.status === 'accepted') || [];
        const currentUserMembership = acceptedMembers.find((member: any) => member.user_id === user.id);
        
        // Always include the owner as a member with edit permissions
        const ownerProfile = Array.isArray(group.profiles) ? group.profiles[0] : group.profiles;
        const ownerAsMember = {
          email: ownerProfile?.email,
          user_name: ownerProfile?.user_name,
          role: 'edit' as const
        };
        
        // Check if owner is already in the members list
        const ownerInMembers = acceptedMembers.some((member: any) => member.user_id === group.owner_id);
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
        
        result.role = currentUserMembership?.role || (group.owner_id === user.id ? 'edit' : null);
        result.members = allMembers;
      } else {
        // For owned groups without member data, set role to 'edit' for owners
        result.role = group.owner_id === user.id ? 'edit' : null;
      }

      return result;
    }) || [];

    return NextResponse.json({ data: transformedData });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { title, description, status, priority, due_date, sort_order } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }
    console.log('Creating task group with email:', user.email);
    // Fetch the user's profile to get the profile id
    // const { data: profile, error: profileError } = await supabase
    //   .from('profiles')
    //   .select('id')
    //   .eq('email', user.email)
    //   .single();
    // console.log('User profile:', profile, 'Error:', profileError);
    // if (profileError || !profile) {
    //   return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    // }

    // Create the task group
    const { data, error } = await supabase
      .from('task_groups')
      .insert({
        owner_id: user.id,
        title: title.trim(),
        description: description?.trim() || null,
        status: status || 'todo',
        priority: priority || 'medium',
        due_date: due_date || null,
        sort_order: sort_order || 0,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating task group:', error);
      return NextResponse.json({ error: 'Failed to create task group' }, { status: 500 });
    }

    return NextResponse.json({ data });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}