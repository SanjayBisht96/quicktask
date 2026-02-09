import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { createClient } from '@/lib/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import { use } from 'react';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get all task groups where the current user is a member
    const { data, error } = await supabase
      .from('group_members')
      .select(`
        role,
        status,
        task_groups (
          id,
          title,
          description,
          status,
          priority,
          due_date,
          sort_order,
          created_at,
          owner_id,
          profiles!task_groups_owner_id_fkey(email)
        )
      `)
      .eq('user_id', user.id)
      .eq('status', 'accepted');

    if (error) {
      console.error('Error fetching shared groups:', error);
      return NextResponse.json({ error: 'Failed to fetch shared groups' }, { status: 500 });
    }

    // Transform the data to flatten the structure
    const transformedData = data?.map((member: any) => ({
      ...member.task_groups,
      role: member.role,
      member_status: member.status
    })) || [];

    return NextResponse.json({ data: transformedData });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}


export async function POST(request: NextRequest) {
  try {
    const { groupId, email, role } = await request.json();

    if (!groupId || !email || !role) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      console.error('Auth error:', userError);
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    console.log('Current user:', user.id);

    // Check if user profile exists
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', user.id)
      .single();

    if (profileError) {
      console.error('Profile error:', profileError);
      return NextResponse.json(
        { error: 'User profile not found' },
        { status: 404 }
      );
    }

    // Check if user owns the group
    const { data: group, error: groupError } = await supabase
      .from('task_groups')
      .select('title')
      .eq('id', groupId)
      .eq('owner_id', user.id)
      .single();

    if (groupError || !group) {
      console.error('Group check error:', groupError);
      return NextResponse.json(
        { error: 'Group not found or access denied' },
        { status: 404 }
      );
    }

    // Check if invitation already exists
    const { data: existingInvite } = await supabase
      .from('group_members')
      .select('id')
      .eq('group_id', groupId)
      .eq('email', email)
      .single();

    if (existingInvite) {
      return NextResponse.json(
        { error: 'Invitation already sent to this email' },
        { status: 400 }
      );
    }

    // Create invitation record (use service client to bypass RLS)
    const serviceSupabase = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { data: invite, error: insertError } = await serviceSupabase
      .from('group_members')
      .upsert({
        user_id: user.id,
        group_id: groupId,
        email: email,
        role: role,
        status: 'pending',
      })
      .select()
      .single();

    if (insertError) {
      console.error('Insert error:', insertError);
      return NextResponse.json(
        { error: `Failed to create invitation: ${insertError.message}` },
        { status: 500 }
      );
    }

    // Send email invitation
    if (resend) {
      const acceptUrl = `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/accept-invitation?token=${invite.id}`;

      const { error: emailError } = await resend.emails.send({
        from: process.env.ONBOARDING_EMAIL!,
        to: [process.env.ADMIN_EMAIL!],
        subject: `You're invited to join "${group.title}" task group`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h1 style="color: #333;">Task Group Invitation</h1>
            <p>You've been invited to join the task group <strong>"${group.title}"</strong>.</p>
            <p>Role: <strong>${role === 'edit' ? 'Can Edit' : 'View Only'}</strong></p>
            <div style="margin: 30px 0;">
              <a href="${acceptUrl}"
                 style="background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
                Accept Invitation
              </a>
            </div>
            <p style="color: #666; font-size: 14px;">
              If you didn't expect this invitation, you can safely ignore this email.
            </p>
          </div>
        `,
      });

      if (emailError) {
        console.error('Email sending error:', emailError);
        // Don't fail the request if email fails, but log it
      }
    } else {
      console.warn('RESEND_API_KEY not configured, skipping email send');
    }

    return NextResponse.json({
      success: true,
      message: 'Invitation sent successfully'
    });

  } catch (error) {
    console.error('Share group error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { groupId, email } = await request.json();

    if (!groupId || !email) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      console.error('Auth error:', userError);
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Check if user owns the group
    const { data: group, error: groupError } = await supabase
      .from('task_groups')
      .select('id, owner_id')
      .eq('id', groupId)
      .eq('owner_id', user.id)
      .single();

    if (groupError || !group) {
      console.error('Group ownership error:', groupError);
      return NextResponse.json(
        { error: 'You do not own this group or group not found' },
        { status: 403 }
      );
    }

    // Remove the member from the group
    const { error: deleteError } = await supabase
      .from('group_members')
      .delete()
      .eq('group_id', groupId)
      .eq('email', email);

    if (deleteError) {
      console.error('Delete member error:', deleteError);
      return NextResponse.json(
        { error: 'Failed to remove member' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Member removed successfully'
    });

  } catch (error) {
    console.error('Remove member error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}