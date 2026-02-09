-- SQL Script to create QuickTasks tables in Supabase
-- Run this in Supabase SQL Editor

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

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

-- Function to check if user can view a task group (breaks RLS recursion)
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

-- Function to check if user can edit a task group (breaks RLS recursion)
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

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();


-- Function to automatically add owner as a member when task group is created
CREATE OR REPLACE FUNCTION public.handle_new_task_group()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Add the owner as a member with edit permissions
  INSERT INTO public.group_members (group_id, user_id, email, role, status, invited_at, accepted_at)
  VALUES (NEW.id, NEW.owner_id, (SELECT email FROM profiles WHERE id = NEW.owner_id), 'edit', 'accepted', NOW(), NOW());
  RETURN NEW;
END;
$$;

create trigger on_task_group_created
after insert on task_groups
for each row
execute function public.handle_new_task_group();


-- Create custom types (enums)
CREATE TYPE task_status AS ENUM ('todo', 'in_progress', 'completed');
CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE member_role AS ENUM ('view', 'edit');
CREATE TYPE invitation_status AS ENUM ('pending', 'accepted', 'declined');

-- Create profiles table (User model)
CREATE TABLE profiles (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    user_name TEXT,
    email TEXT,
    avatar_url TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create task_groups table
CREATE TABLE task_groups (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    owner_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    status task_status DEFAULT 'todo',
    priority task_priority DEFAULT 'medium',
    due_date TIMESTAMP WITH TIME ZONE,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create tasks table
CREATE TABLE tasks (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    group_id TEXT NOT NULL REFERENCES task_groups(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    status task_status DEFAULT 'todo',
    priority task_priority DEFAULT 'medium',
    due_date TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sort_order INTEGER DEFAULT 0
);

-- Create group_members table
CREATE TABLE group_members (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    group_id TEXT NOT NULL REFERENCES task_groups(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role member_role DEFAULT 'view',
    status invitation_status DEFAULT 'pending',
    invited_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    accepted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(group_id, email)
);

-- Create audit_logs table
CREATE TABLE audit_logs (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    old_value JSONB,
    new_value JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security (RLS) - Important for Supabase
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Create basic RLS policies (you may want to customize these)
-- Allow users to read their own profile (using auth.uid() for client-side queries)
CREATE POLICY "Users can view own profile" ON profiles
    FOR SELECT USING (owner_id = current_setting('app.current_user_id', true));

-- Allow users to update their own profile
CREATE POLICY "Users can update own profile" ON profiles
    FOR UPDATE USING (current_setting('app.current_user_id', true) = id);

-- Allow users to insert their own profile
CREATE POLICY "Users can insert own profile" ON profiles
    FOR INSERT WITH CHECK (current_setting('app.current_user_id', true) = id);

-- Allow users to view task groups they own or are members of
CREATE POLICY "Users can view their task groups" ON task_groups
    FOR SELECT USING (public.can_view_group(id));

-- Allow users to create task groups
CREATE POLICY "Users can create task groups" ON task_groups
    FOR INSERT WITH CHECK (owner_id = current_setting('app.current_user_id', true));

-- Allow owners to update their task groups
CREATE POLICY "Owners can update task groups" ON task_groups
    FOR UPDATE USING (owner_id = current_setting('app.current_user_id', true));

-- Allow owners to delete their task groups
CREATE POLICY "Owners can delete task groups" ON task_groups
    FOR DELETE USING (owner_id = current_setting('app.current_user_id', true));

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

-- Allow users to view group memberships (their own or groups they own)
CREATE POLICY "Users can view group memberships" ON group_members
    FOR SELECT USING (
        user_id = current_setting('app.current_user_id', true) OR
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

-- Allow users to view audit logs for tasks they can access
CREATE POLICY "Users can view audit logs for accessible tasks" ON audit_logs
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM tasks t
            WHERE t.id = audit_logs.task_id
            AND public.can_view_group(t.group_id)
        )
    );

-- Allow users to create audit logs for tasks they can modify
CREATE POLICY "Users can create audit logs for modifiable tasks" ON audit_logs
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM tasks t
            WHERE t.id = audit_logs.task_id
            AND public.can_edit_group(t.group_id)
        )
    );

-- 1. Grant usage on the schema itself
GRANT USAGE ON SCHEMA public TO authenticated;

-- 2. Grant access to all tables in public
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;

-- 3. Grant access to all sequences (this is usually why Inserts fail!)
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- 4. Grant access to your custom Enums specifically
-- (Replace these with any other custom types you created)
GRANT USAGE ON TYPE task_status TO authenticated;
GRANT USAGE ON TYPE task_priority TO authenticated;
GRANT USAGE ON TYPE member_role TO authenticated;
GRANT USAGE ON TYPE invitation_status TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;

-- Force the table to be owned by the primary postgres role
ALTER TABLE public.group_members OWNER TO authenticated;

-- Ensure the service_role is a member of the postgres role (usually is, but let's be sure)
GRANT authenticated TO service_role;