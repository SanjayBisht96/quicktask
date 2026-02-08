'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  Box,
  Typography,
  CircularProgress,
  Alert,
  Button,
  Card,
  CardContent
} from '@mui/material';
import { CheckCircle, Error } from '@mui/icons-material';

function AcceptInvitationContent() {
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  useEffect(() => {
    const acceptInvitation = async () => {
      if (!token) {
        setStatus('error');
        setMessage('Invalid invitation link');
        return;
      }

      try {
        const supabase = createClient();

        // Get current user
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) {
          // User not logged in, redirect to login with return URL
          router.push(`/auth/login?returnUrl=${encodeURIComponent(window.location.pathname + window.location.search)}`);
          return;
        }

        // Find the invitation
        const { data: invitation, error: inviteError } = await supabase
          .from('group_members')
          .select(`
            id,
            group_id,
            email,
            role,
            task_groups!inner(title)
          `)
          .eq('id', token)
          .eq('status', 'pending')
          .single();

        if (inviteError || !invitation) {
          setStatus('error');
          setMessage('Invitation not found or already processed');
          return;
        }

        // For now, we'll accept any logged-in user (in production, you'd verify email matches)
        // Update the invitation to accepted
        const { error: updateError } = await supabase
          .from('group_members')
          .update({
            user_id: user.id,
            status: 'accepted',
            accepted_at: new Date().toISOString(),
          })
          .eq('id', token);

        if (updateError) {
          setStatus('error');
          setMessage('Failed to accept invitation');
          return;
        }

        setStatus('success');
        setMessage(`Successfully joined "${(invitation.task_groups as any).title}" task group!`);

        // Redirect to shared groups page after a delay
        setTimeout(() => {
          router.push('/protected/shared-groups');
        }, 2000);

      } catch (error) {
        console.error('Accept invitation error:', error);
        setStatus('error');
        setMessage('An unexpected error occurred');
      }
    };

    acceptInvitation();
  }, [token, router]);

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        p: 2,
      }}
    >
      <Card sx={{ maxWidth: 500, width: '100%' }}>
        <CardContent sx={{ textAlign: 'center', py: 4 }}>
          {status === 'loading' && (
            <>
              <CircularProgress size={60} sx={{ mb: 2 }} />
              <Typography variant="h6">Processing invitation...</Typography>
            </>
          )}

          {status === 'success' && (
            <>
              <CheckCircle sx={{ fontSize: 60, color: 'success.main', mb: 2 }} />
              <Typography variant="h6" color="success.main" gutterBottom>
                Invitation Accepted!
              </Typography>
              <Typography variant="body1" sx={{ mb: 2 }}>
                {message}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Redirecting to shared groups...
              </Typography>
            </>
          )}

          {status === 'error' && (
            <>
              <Error sx={{ fontSize: 60, color: 'error.main', mb: 2 }} />
              <Typography variant="h6" color="error.main" gutterBottom>
                Error
              </Typography>
              <Alert severity="error" sx={{ mb: 2 }}>
                {message}
              </Alert>
              <Button
                variant="contained"
                onClick={() => router.push('/protected')}
              >
                Go to Dashboard
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}

export default function AcceptInvitationPage() {
  return (
    <Suspense fallback={
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.default',
        }}
      >
        <CircularProgress size={60} />
      </Box>
    }>
      <AcceptInvitationContent />
    </Suspense>
  );
}