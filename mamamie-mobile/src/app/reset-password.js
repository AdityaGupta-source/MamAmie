import React from 'react';
import { router } from 'expo-router';
import ResetPasswordScreen from '../features/auth/ResetPasswordScreen';

// Opened from the password reset email; reachable before setup, like sign-in.
export default function ResetPasswordRoute() {
  return <ResetPasswordScreen onSignIn={() => router.replace('/auth')} />;
}
