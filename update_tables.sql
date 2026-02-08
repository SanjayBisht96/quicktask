-- Update script to add email-based sharing functionality
-- Run this in Supabase SQL Editor to update your existing database

-- Add new enum for invitation status
CREATE TYPE invitation_status AS ENUM ('pending', 'accepted', 'declined');

-- Add new columns to group_members table
ALTER TABLE group_members
ADD COLUMN IF NOT EXISTS email TEXT,
ADD COLUMN IF NOT EXISTS status invitation_status DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMP WITH TIME ZONE;

-- Add email column to profiles table
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS email TEXT;

-- Make email required for new invitations (existing records may have null)
-- For existing records, we'll need to handle this differently

-- Update existing group_members records to have accepted status
UPDATE group_members
SET status = 'accepted', accepted_at = invited_at
WHERE status IS NULL;

-- Now make email required for future inserts
-- Note: This will fail if there are existing null emails, so we handle that above

-- Create security definer functions to check access (updated to use current_setting)
CREATE OR REPLACE FUNCTION public.can_view_group(group_id_param TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    current_user_id TEXT;
BEGIN
    current_user_id := current_setting('app.current_user_id', true);
    IF current_user_id IS NULL THEN
        RETURN FALSE;
    END IF;

    -- Check if user is the owner
    IF EXISTS (SELECT 1 FROM task_groups WHERE id = group_id_param AND owner_id = current_user_id) THEN
        RETURN TRUE;
    END IF;

    -- Check if user is an accepted member
    IF EXISTS (SELECT 1 FROM group_members
               WHERE group_id = group_id_param
               AND user_id = current_user_id
               AND status = 'accepted') THEN
        RETURN TRUE;
    END IF;

    RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public.can_edit_group(group_id_param TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    current_user_id TEXT;
BEGIN
    current_user_id := current_setting('app.current_user_id', true);
    IF current_user_id IS NULL THEN
        RETURN FALSE;
    END IF;

    -- Check if user is the owner
    IF EXISTS (SELECT 1 FROM task_groups WHERE id = group_id_param AND owner_id = current_user_id) THEN
        RETURN TRUE;
    END IF;

    -- Check if user is an accepted member with edit role
    IF EXISTS (SELECT 1 FROM group_members
               WHERE group_id = group_id_param
               AND user_id = current_user_id
               AND status = 'accepted'
               AND role = 'edit') THEN
        RETURN TRUE;
    END IF;

    RETURN FALSE;
END;
$$;

-- Update RLS policies for the new structure
DROP POLICY IF EXISTS "Users can view group memberships" ON group_members;
DROP POLICY IF EXISTS "Group owners can manage memberships" ON group_members;

-- Allow users to view group memberships (their own or groups they own)
CREATE POLICY "Users can view group memberships" ON group_members
    FOR SELECT USING (
        user_id = current_setting('app.current_user_id', true) OR
        email = (SELECT email FROM profiles WHERE id = current_setting('app.current_user_id', true)) OR
        public.can_edit_group(group_id)
    );

-- Allow group owners to manage memberships
CREATE POLICY "Group owners can manage memberships" ON group_members
    FOR ALL USING (public.can_edit_group(group_id));

-- Allow group owners to create pending invitations
CREATE POLICY "Group owners can create pending invitations" ON group_members
    FOR INSERT WITH CHECK (
        public.can_edit_group(group_id) AND status = 'pending'
    );

-- Update task access policies to only allow accepted members
DROP POLICY IF EXISTS "Users can view tasks in accessible groups" ON tasks;
DROP POLICY IF EXISTS "Users can create tasks in editable groups" ON tasks;
DROP POLICY IF EXISTS "Users can update tasks in editable groups" ON tasks;
DROP POLICY IF EXISTS "Users can delete tasks in editable groups" ON tasks;

-- Allow users to view tasks in groups they have access to
CREATE POLICY "Users can view tasks in accessible groups" ON tasks
    FOR SELECT USING (public.can_view_group(group_id));

-- Allow users to create tasks in groups they can edit
CREATE POLICY "Users can create tasks in editable groups" ON tasks
    FOR INSERT WITH CHECK (public.can_edit_group(group_id));

-- Allow users to update tasks in groups they can edit
CREATE POLICY "Users can update tasks in editable groups" ON tasks
    FOR UPDATE USING (public.can_edit_group(group_id));

-- Allow users to delete tasks in groups they can edit
CREATE POLICY "Users can delete tasks in editable groups" ON tasks
    FOR DELETE USING (public.can_edit_group(group_id));
```

-- Function to set the current user ID in PostgreSQL session
CREATE OR REPLACE FUNCTION public.set_current_user(user_id TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM set_config('app.current_user_id', user_id, false);
END;
$$;

-- Function to test that current_setting works for RLS
CREATE OR REPLACE FUNCTION public.test_current_setting()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN current_setting('app.current_user_id', true);
END;
$$;