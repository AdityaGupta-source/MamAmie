import React from 'react';
import { router } from 'expo-router';
import AuthScreen from '../features/auth/AuthScreen';

export default function AuthRoute() {
  function handleDone() {
    // Dismiss the modal first, then navigate to the app root.
    // Using dismissAll() ensures the modal stack is fully cleared before
    // the guard in _layout.js re-evaluates and routes to (main).
    if (router.canDismiss()) {
      router.dismissAll();
    } else {
      router.replace('/');
    }
  }

  return (
    <AuthScreen
      onDone={handleDone}
      onClose={() => (router.canDismiss() ? router.dismiss() : router.replace('/'))}
    />
  );
}
