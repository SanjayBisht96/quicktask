import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/dist/server/request/cookies';

export async function GET() {
  try {
    const supabase = await createClient();

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Fetch task groups that the user can access
    const { data, error } = await supabase
      .from('task_groups')
      .select('id, title, description, status, priority, due_date, sort_order, created_at')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching task groups:', error);
      return NextResponse.json({ error: 'Failed to fetch task groups' }, { status: 500 });
    }

    return NextResponse.json({ data });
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